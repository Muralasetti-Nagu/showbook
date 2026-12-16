import { Queue } from "bullmq";
import "dotenv/config";

// BullMQ needs its own Redis connection settings.
// Our REDIS_URL looks like redis://localhost:6379
const redisUrl = new URL(process.env.REDIS_URL || "redis://localhost:6379");

export const queueConnection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  maxRetriesPerRequest: null,
};

export const bookingQueue = new Queue("booking-jobs", {
  connection: queueConnection,
});

// Job 1: after a booking is confirmed, send the ticket confirmation.
// Runs as soon as a worker is free.
export async function addTicketConfirmationJob(bookingId: string) {
  await bookingQueue.add(
    "send-ticket-confirmation",
    { bookingId },
    { attempts: 3, backoff: { type: "exponential", delay: 1000 } }
  );
}

// Job 2: if a hold is not confirmed in time, release the seats.
// Runs after a delay (10 minutes for a normal hold).
export async function scheduleHoldReleaseJob(bookingId: string, delayMs: number) {
  await bookingQueue.add(
    "release-expired-hold",
    { bookingId },
    { delay: delayMs, attempts: 3, backoff: { type: "exponential", delay: 1000 } }
  );
}