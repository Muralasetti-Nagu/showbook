import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";
import { requireAuth, requireAdmin, type AuthRequest } from "../middleware/auth";

const router = Router();

const createEventSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  date: z.string().min(1),
  venueId: z.string().min(1),
  price: z.number().int().positive(),
  totalSeats: z.number().int().positive(),
});

// GET /events — list, with the simple 60s Redis cache
router.get("/", async (_req: Request, res: Response) => {
  const cached = await redis.get("events:list");
  if (cached) {
    return res.json(JSON.parse(cached));
  }

  const events = await prisma.event.findMany({
    orderBy: { date: "asc" },
    include: { venue: true },
  });

  await redis.set("events:list", JSON.stringify(events), "EX", 60);
  return res.json(events);
});

// GET /events/:id — one event
router.get("/:id/seats", async (req, res) => {
  const { id } = req.params;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid event id" });
  }

  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) {
    return res.status(404).json({ error: "Event not found" });
  }

  const seats = await prisma.seat.findMany({
    where: { eventId: id },
    orderBy: [{ row: "asc" }, { number: "asc" }],
    select: {
      id: true,
      row: true,
      number: true,
      status: true,
      heldUntil: true,
    },
  });

  res.json({ eventId: id, total: seats.length, seats });
});

// POST /events — admin only
router.post("/", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = createEventSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid event data" });
  }
  const { title, description, date, venueId, price, totalSeats } = parsed.data;

  const eventDate = new Date(date);
  if (Number.isNaN(eventDate.getTime())) {
    return res.status(400).json({ error: "Invalid date" });
  }

  const venue = await prisma.venue.findUnique({ where: { id: venueId } });
  if (!venue) {
    return res.status(400).json({ error: "Venue not found" });
  }

  const event = await prisma.event.create({
    data: { title, description, date: eventDate, venueId, price, totalSeats },
  });

  // The list changed, so throw away the cached list
  await redis.del("events:list");
  return res.status(201).json(event);
});

export default router;