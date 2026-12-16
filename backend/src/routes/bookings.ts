import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "crypto";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";
import { requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { addTicketConfirmationJob, scheduleHoldReleaseJob } from "../lib/queue";

const router = Router();
const HOLD_SECONDS = 600; // 10 minutes

const holdSchema = z.object({
  eventId: z.string(),
  seatIds: z.array(z.string()).min(1).max(10),
});

// POST /bookings/hold — hold seats for 10 minutes
router.post(
  "/hold",
  requireAuth,
  rateLimit({ windowSeconds: 60, maxRequests: 10, keyPrefix: "hold" }),
  async (req, res) => {
  const parsed = holdSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "eventId and seatIds are required" });
  }
  const { eventId, seatIds } = parsed.data;
  const userId = (req as any).user.id;
  const heldUntil = new Date(Date.now() + HOLD_SECONDS * 1000);

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    return res.status(404).json({ error: "Event not found" });
  }

  // 1. Redis lock for each seat — NX means "only if no one else holds it"
  const redisKeys = seatIds.map((id) => `seat:hold:${id}`);
  for (const key of redisKeys) {
    const locked = await redis.set(key, userId, "EX", HOLD_SECONDS, "NX");
    if (!locked) {
      // One seat was already held — release the ones we just locked
      for (const k of redisKeys) await redis.del(k);
      return res.status(409).json({ error: "One or more seats are already held" });
    }
  }

  try {
    // 2. Postgres transaction — all or nothing
    const booking = await prisma.$transaction(async (tx) => {
      const seats = await tx.seat.findMany({
        where: { id: { in: seatIds }, eventId },
      });
      if (seats.length !== seatIds.length) {
        throw new Error("SEAT_NOT_FOUND");
      }
      if (seats.some((s) => s.status !== "AVAILABLE")) {
        throw new Error("SEAT_NOT_AVAILABLE");
      }

      const updated = await tx.seat.updateMany({
        where: { id: { in: seatIds }, status: "AVAILABLE" },
        data: {
          status: "HELD",
          heldByUserId: userId,
          heldUntil,
          version: { increment: 1 },
        },
      });
      if (updated.count !== seatIds.length) {
        throw new Error("SEAT_NOT_AVAILABLE");
      }

      return tx.booking.create({
        data: {
          userId,
          eventId,
          status: "HELD",
          totalAmount: event.price * seatIds.length,
          idempotencyKey: randomUUID(),
          seats: { create: seatIds.map((seatId) => ({ seatId })) },
        },
      });
    });

    await redis.del(`event:${eventId}:seats`);

    await scheduleHoldReleaseJob(booking.id, HOLD_SECONDS * 1000);

    return res.status(201).json({
      bookingId: booking.id,
      status: booking.status,
      totalAmountRupees: booking.totalAmount / 100,
      heldUntil,
      seatIds,
    });
  } catch (err) {
    // 3. Postgres failed — release the Redis locks we took
    for (const k of redisKeys) await redis.del(k);
    return res.status(409).json({ error: "One or more seats are not available" });
  }
});

// POST /bookings/:id/confirm — confirm a held booking (mock payment)
router.post("/:id/confirm", requireAuth, async (req, res) => {
  const { id } = req.params;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid booking id" });
  }
  const userId = (req as any).user.id;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { seats: { include: { seat: true } } },
  });
  if (!booking || booking.userId !== userId) {
    return res.status(404).json({ error: "Booking not found" });
  }
  if (booking.status !== "HELD") {
    return res.status(409).json({ error: "Booking is not held" });
  }

  const now = new Date();
  const expired = booking.seats.some(
    (bs) => bs.seat.heldUntil && bs.seat.heldUntil < now
  );
  if (expired) {
    return res.status(410).json({ error: "Hold has expired" });
  }

  const seatIds = booking.seats.map((bs) => bs.seatId);

  const result = await prisma.$transaction(async (tx) => {
    await tx.seat.updateMany({
      where: { id: { in: seatIds } },
      data: { status: "BOOKED", heldUntil: null },
    });

    const confirmed = await tx.booking.update({
      where: { id },
      data: { status: "CONFIRMED" },
    });

    await tx.payment.create({
      data: {
        bookingId: id,
        status: "SUCCESS",
        amount: booking.totalAmount,
        providerRef: `mock-${randomUUID()}`,
      },
    });

    const ticket = await tx.ticket.create({
      data: { bookingId: id, qrCode: randomUUID() },
    });

    return { confirmed, ticket };
  });

  for (const seatId of seatIds) {
    await redis.del(`seat:hold:${seatId}`);
  }
  await redis.del(`event:${booking.eventId}:seats`);

  await addTicketConfirmationJob(result.confirmed.id);

  return res.json({
    bookingId: result.confirmed.id,
    status: result.confirmed.status,
    totalAmountRupees: result.confirmed.totalAmount / 100,
    ticketQrCode: result.ticket.qrCode,
    seatIds,
  });
});

// POST /bookings/:id/cancel — cancel a held booking and release seats
router.post("/:id/cancel", requireAuth, async (req, res) => {
  const { id } = req.params;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid booking id" });
  }
  const userId = (req as any).user.id;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { seats: true },
  });
  if (!booking || booking.userId !== userId) {
    return res.status(404).json({ error: "Booking not found" });
  }
  if (booking.status !== "HELD") {
    return res.status(409).json({ error: "Only a held booking can be cancelled" });
  }

  const seatIds = booking.seats.map((bs) => bs.seatId);

  await prisma.$transaction(async (tx) => {
    await tx.bookingSeat.deleteMany({ where: { bookingId: id } });

    await tx.seat.updateMany({
      where: { id: { in: seatIds } },
      data: { status: "AVAILABLE", heldByUserId: null, heldUntil: null },
    });

    await tx.booking.update({
      where: { id },
      data: { status: "CANCELLED" },
    });
  });

  for (const seatId of seatIds) {
    await redis.del(`seat:hold:${seatId}`);
  }

  await redis.del(`event:${booking.eventId}:seats`);

  return res.json({
    bookingId: id,
    status: "CANCELLED",
    seatIds,
  });
});

export default router;