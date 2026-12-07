import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  // Clear in an order that respects foreign keys (children first).
  await prisma.ticket.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.bookingSeat.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.event.deleteMany();
  await prisma.venue.deleteMany();

  const venue = await prisma.venue.create({
    data: { name: "Grand Arena", city: "Hyderabad", rows: 10, seatsPerRow: 12 },
  });

  const events = [
    {
      title: "Comedy Night Live",
      description: "An evening of stand-up comedy.",
      date: new Date("2026-12-19T18:30:00+05:30"),
      price: 49900, // paise = Rs 499
    },
    {
      title: "Rock Night Live",
      description: "A live rock concert.",
      date: new Date("2026-12-26T19:00:00+05:30"),
      price: 79900, // paise = Rs 799
    },
  ];

  for (const e of events) {
    const event = await prisma.event.create({
      data: { ...e, venueId: venue.id, totalSeats: 120 },
    });
    const seats = [];
    for (let r = 0; r < 10; r++) {
      const row = String.fromCharCode("A".charCodeAt(0) + r); // A..J
      for (let n = 1; n <= 12; n++) {
        seats.push({ eventId: event.id, row, number: n });
      }
    }
    await prisma.seat.createMany({ data: seats });
    console.log(`Created event "${event.title}" with 120 seats`);
  }

  console.log("Seed done: 1 venue, 2 events, 240 seats");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });