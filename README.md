# ShowBook — Ticket Booking App

A BookMyShow-style ticket booking app, built from scratch to learn
real backend and system-design concepts.

**What it does:** browse events → open a seat map → pick seats →
seats are held for 10 minutes while you check out → confirm
(mock payment) → get a ticket. Unconfirmed holds release automatically.

**Stack (all free):**
- Frontend: React + Vite + Tailwind CSS
- Backend: Node.js + Express + TypeScript
- Database: PostgreSQL + Prisma
- Cache / seat locks / rate limiting: Redis
- Queue: BullMQ (ticket + email jobs)
- Local services: Docker Compose (Postgres 16 + Redis 7)

**Status:** Step 1 in progress — setup only so far.
See `STEP1.md` for the step-by-step plan, and
`backend/prisma/schema.prisma` for the database design.

## Run locally (Windows)

1. Install Node.js, Git, VS Code, and Docker Desktop.
   Start Docker Desktop and wait until it says "Engine running".
2. Clone this repo and open it in VS Code.
3. Copy `backend/.env.example` to `backend/.env`.
4. Start the database and cache:
   `docker compose up -d`
5. Check they are healthy:
   `docker compose ps`

Never commit a real `.env` file — it holds secrets.
