import { Request, Response, NextFunction } from "express";
import { redis } from "../lib/redis";

type RateLimitOptions = {
  windowSeconds: number;
  maxRequests: number;
  keyPrefix: string;
};

export function rateLimit(options: RateLimitOptions) {
  const { windowSeconds, maxRequests, keyPrefix } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = (req as any).user?.id;
    const identity = userId ?? req.ip ?? "unknown";
    const key = `rate:${keyPrefix}:${identity}`;

    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }

    if (count > maxRequests) {
      const ttl = await redis.ttl(key);
      res.setHeader("Retry-After", String(ttl > 0 ? ttl : windowSeconds));
      return res.status(429).json({ error: "Too many requests, please try again later" });
    }

    next();
  };
}