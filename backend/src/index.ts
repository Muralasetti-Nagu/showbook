import 'dotenv/config';
import express from 'express';
import { Pool } from 'pg';
import Redis from 'ioredis';
import authRouter from './routes/auth';
import eventsRouter from './routes/events';
import bookingsRouter from "./routes/bookings";
import { rateLimit } from "./middleware/rateLimit";
import { startWorker } from "./lib/worker";

const app = express();
app.use(express.json());
app.use(rateLimit({ windowSeconds: 900, maxRequests: 100, keyPrefix: "global" }));
app.use('/auth', authRouter);
app.use('/events', eventsRouter);
app.use("/bookings", bookingsRouter);
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

// Connect to Postgres (the database)
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Connect to Redis (the fast memory)
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// The health check route — GET /health
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1'); // tiny test query: "Postgres, are you alive?"
    const pong = await redis.ping(); // Redis replies "PONG" if it's alive
    res.json({ status: 'ok', db: 'ok', redis: pong === 'PONG' ? 'ok' : 'error' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'error', redis: 'error' });
  }
});

app.listen(PORT, () => {
  console.log(`ShowBook backend running on http://localhost:${PORT}`);
  startWorker();
});