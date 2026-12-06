# ShowBook — Step 1 starter (prepared, not started)

Prepared Dec 5, 2026, from the full plan delivered in chat that evening.
Status: **draft files only — nothing run, deployed, or pushed to GitHub.**
The user asked to see the full plan first; the plan was delivered and the next
step is for the user to say "start Step 1".

## What's in this folder

- `docker-compose.yml` — Postgres 16 + Redis 7, local only, with healthchecks.
  Ports: Postgres 5432, Redis 6379. Data in named volumes.
- `backend/.env.example` — copy to `backend/.env`. Local values match the compose
  file. No real secrets in this repo.
- `backend/prisma/schema.prisma` — schema draft matching BUILD_PLAN.md (users,
  venues, events, seats, bookings, booking_seats, payments, tickets, with the
  indexes and unique constraints from the plan). The `generator`/`datasource`
  block is commented at the top, to be added in Step 2 when the backend is
  scaffolded. No migration has been run.

## Step 1, when the user says go

1. Check Docker is installed and running on the user's machine
   (`docker --version`, `docker compose version`).
2. Create the GitHub repo for ShowBook — needs the repo-access step the user
   was told about on Dec 5: GitHub authorisation succeeded, but an account
   owner / org admin still has to choose which repositories Muse can access,
   and the user has to come back so Muse can verify access before using them.
   Do not push anything until that verification is done.
3. From this folder: `docker compose up -d`, then `docker compose ps` to confirm
   both services are healthy.
4. Scaffold backend (Node + Express + TypeScript) and frontend (React + Vite +
   Tailwind) in this folder, add the Prisma generator/datasource, and add a
   `GET /health` endpoint returning `{ db: "ok", redis: "ok" }`.
5. Verify: `curl localhost:3000/health` (once the API is running) and
   `docker compose exec postgres pg_isready` / `redis-cli ping`.

## Things to check with the user before Step 1 runs

- Docker installed on their machine? (If not, install it first — free.)
- Repo name / GitHub repo for ShowBook, and the repo-access verification above.
- Nothing else: all services in the plan are free tiers, no payment needed.
