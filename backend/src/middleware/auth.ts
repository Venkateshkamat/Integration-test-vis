import type { Request, Response, NextFunction } from "express";
import { COOKIE_NAME, verifyAuthToken } from "../auth/jwt";
import { UserModel, type UserDoc } from "../models/user.model";

declare module "express-serve-static-core" {
  interface Request {
    user?: UserDoc;
  }
}

function extractToken(req: Request): string | null {
  const cookie = (req as Request & { cookies?: Record<string, unknown> }).cookies?.[COOKIE_NAME];
  if (typeof cookie === "string" && cookie.length > 0) return cookie;
  const auth = req.header("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token.length > 0) return token;
  }
  return null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "not authenticated" });
    return;
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: "invalid or expired token" });
    return;
  }
  const user = await UserModel.findById(payload.sub).exec();
  if (!user) {
    res.status(401).json({ error: "account not found" });
    return;
  }
  req.user = user;
  next();
}

export function requireApproved(req: Request, res: Response, next: NextFunction): void {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "not authenticated" });
    return;
  }
  if (user.role === "admin") {
    next();
    return;
  }
  if (user.status !== "approved") {
    res.status(403).json({ error: "account not approved", status: user.status });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "not authenticated" });
    return;
  }
  if (user.role !== "admin") {
    res.status(403).json({ error: "admin access required" });
    return;
  }
  next();
}
