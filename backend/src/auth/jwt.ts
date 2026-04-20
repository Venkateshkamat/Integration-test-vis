import jwt from "jsonwebtoken";
import { env } from "../config/env";

const TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

export interface AuthTokenPayload {
  sub: string;
}

export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId } satisfies AuthTokenPayload, env.JWT_SECRET, {
    expiresIn: TOKEN_LIFETIME_SECONDS,
    algorithm: "HS256",
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded !== "object" || decoded === null || typeof (decoded as { sub?: unknown }).sub !== "string") {
      return null;
    }
    return { sub: (decoded as { sub: string }).sub };
  } catch {
    return null;
  }
}

export const COOKIE_NAME = "auth";
export const COOKIE_MAX_AGE_MS = TOKEN_LIFETIME_SECONDS * 1000;
