import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

// The shape of what we put inside the JWT in auth.ts
interface JwtPayload {
  userId: string;
  role: string;
}

// A request that can carry the logged-in user
export interface AuthRequest extends Request {
  user?: { id: string; role: string };
}

// Checks the token on protected routes
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid token" });
  }

  const token = header.slice(7); // remove "Bearer " from the front
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set in .env");

  try {
    const payload = jwt.verify(token, secret) as JwtPayload;
    req.user = { id: payload.userId, role: payload.role };
    next(); // token is good — let the request continue to the route
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Only lets ADMIN users through — use after requireAuth
export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin only" });
  }
  next();
}