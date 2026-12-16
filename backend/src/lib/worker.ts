import { Worker } from "bullmq";
import { queueConnection } from "./queue";
import { prisma } from "./prisma";
import { redis } from "./redis";

export function startWorker() {
  const worker = new Worker(
    "booking-jobs",
    async (job) => {
      const { bookingId } = job.data as { bookingId: string };

      if (job.name === "send-ticket-confirmation") {
        const booking = await prisma.booking.findUnique({
          where: { id: bookingId },
          include: { user: true, event: true, tickets: true },
        });
        if (!booking) {
          console.log(`[worker] Booking ${bookingId} not found, skipping email`);
          return;
        }
        // Mock email for now — a real provider would send here.
        console.log(
          `[worker] Ticket confirmation email to ${booking.user.email} ` +
          `for "${booking.event.title}", amount Rs.${booking.totalAmount / 100}, ` +
          `ticket QR ${booking.tickets[0]?.qrCode ?? "none"}`
        );
        return;
      }

      if (job.name === "release-expired-hold") {
        const booking = await prisma.booking.findUnique({
          where: { id: bookingId },
        });
        if (!booking || booking.status !== "HELD") {
          console.log(`[worker] Booking ${bookingId} is not HELD anymore, nothing to release`);
          return;
        }

        const bookingSeats = await prisma.bookingSeat.findMany({
          where: { bookingId },
        });
        const seatIds = bookingSeats.map((bs) => bs.seatId);

        let released = false;

        await prisma.$transaction(async (tx) => {
        const claimed = await tx.booking.updateMany({
            where: { id: bookingId, status: "HELD" },
            data: { status: "EXPIRED" },
        });

        if (claimed.count === 0) {
            return;
        }

        released = true;

        await tx.bookingSeat.deleteMany({ where: { bookingId } });
        await tx.seat.updateMany({
            where: { id: { in: seatIds }, status: "HELD" },
            data: { status: "AVAILABLE", heldByUserId: null, heldUntil: null },
        });
        });

        if (!released) {
        console.log(`[worker] Booking ${bookingId} changed before release, nothing to do`);
        return;
        }

        for (const seatId of seatIds) {
          await redis.del(`seat:hold:${seatId}`);
        }
        await redis.del(`event:${booking.eventId}:seats`);

        console.log(`[worker] Released expired hold ${bookingId}, seats back to AVAILABLE`);
        return;
      }

      console.log(`[worker] Unknown job name: ${job.name}`);
    },
    { connection: queueConnection }
  );

  worker.on("completed", (job) => {
    console.log(`[worker] Job ${job.name} (${job.id}) completed`);
  });

  worker.on("failed", (job, err) => {
    console.log(`[worker] Job ${job?.name} (${job?.id}) failed: ${err.message}`);
  });

  console.log("[worker] Booking worker started, waiting for jobs");
  return worker;
}