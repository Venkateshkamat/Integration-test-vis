import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { HttpError } from "../middleware/errorHandler";
import { UserModel, toPublicUser } from "../models/user.model";
import { LoginEventModel } from "../models/loginEvent.model";
import { hashPassword, verifyPassword } from "../auth/password";
import { COOKIE_MAX_AGE_MS, COOKIE_NAME, signAuthToken } from "../auth/jwt";
import { env, isProduction } from "../config/env";

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;
const MAX_DISPLAY_NAME_LENGTH = 120;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normaliseEmail(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "invalid email");
  const v = value.trim().toLowerCase();
  if (v.length === 0 || v.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(v)) {
    throw new HttpError(400, "invalid email");
  }
  return v;
}

function validatePassword(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "invalid password");
  if (value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    throw new HttpError(400, `password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`);
  }
  return value;
}

function validateDisplayName(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "invalid display name");
  const v = value.trim();
  if (v.length === 0 || v.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new HttpError(400, "invalid display name");
  }
  return v;
}

function clientIp(req: Request): string {
  const xff = req.header("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.ip ?? "unknown";
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });
}

function clearAuthCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/",
  });
}

const isTestEnv = process.env.NODE_ENV === "test";

const loginLimiter = isTestEnv
  ? (_req: unknown, _res: unknown, next: () => void) => next()
  : rateLimit({
      windowMs: 60_000,
      limit: 10,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "too many login attempts; try again in a minute" },
    });

const signupLimiter = isTestEnv
  ? (_req: unknown, _res: unknown, next: () => void) => next()
  : rateLimit({
      windowMs: 60_000,
      limit: 5,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "too many signup attempts; try again in a minute" },
    });

export const authRouter = Router();

authRouter.post(
  "/signup",
  signupLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const email = normaliseEmail(body.email);
    const password = validatePassword(body.password);
    const displayName = validateDisplayName(body.displayName);

    if (email === env.ADMIN_EMAIL) {
      throw new HttpError(409, "that email is reserved");
    }
    const existing = await UserModel.findOne({ email }).exec();
    if (existing) {
      throw new HttpError(409, "an account with that email already exists");
    }

    const passwordHash = await hashPassword(password);
    const user = await UserModel.create({
      email,
      displayName,
      passwordHash,
      role: "user",
      status: "pending",
    });

    res.status(201).json({ user: toPublicUser(user) });
  }),
);

authRouter.post(
  "/login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const email = normaliseEmail(body.email);
    const password = validatePassword(body.password);

    const user = await UserModel.findOne({ email }).exec();
    const ip = clientIp(req);
    const userAgent = (req.header("user-agent") ?? "").slice(0, 500);
    const baseEvent = { email, ip, userAgent };

    if (!user) {
      await LoginEventModel.create({ ...baseEvent, userId: null, success: false, reason: "unknown_email" });
      throw new HttpError(401, "invalid email or password");
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      await LoginEventModel.create({ ...baseEvent, userId: user._id, success: false, reason: "bad_password" });
      throw new HttpError(401, "invalid email or password");
    }

    if (user.status === "rejected") {
      await LoginEventModel.create({ ...baseEvent, userId: user._id, success: false, reason: "rejected" });
      throw new HttpError(403, "your account has been rejected");
    }

    if (user.role !== "admin" && user.status !== "approved") {
      await LoginEventModel.create({ ...baseEvent, userId: user._id, success: false, reason: "not_approved" });
    } else {
      await LoginEventModel.create({ ...baseEvent, userId: user._id, success: true, reason: "ok" });
    }

    const token = signAuthToken(user._id.toString());
    setAuthCookie(res, token);
    res.json({ user: toPublicUser(user) });
  }),
);

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: toPublicUser(req.user!) });
  }),
);
