import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

function required(name: string, value: string | undefined): string {
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const NODE_ENV = process.env.NODE_ENV ?? "development";
const isTest = NODE_ENV === "test";
const isProd = NODE_ENV === "production";

const MIN_JWT_SECRET_LENGTH = 32;
function validateJwtSecret(value: string): string {
  if (isProd && value.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters in production (got ${value.length})`,
    );
  }
  return value;
}

const MIN_ADMIN_PASSWORD_LENGTH = 12;
function validateAdminPassword(value: string): string {
  if (isProd && value.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters in production (got ${value.length})`,
    );
  }
  return value;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function normaliseEmail(value: string): string {
  const v = value.trim().toLowerCase();
  if (!isValidEmail(v)) throw new Error(`invalid ADMIN_EMAIL: ${value}`);
  return v;
}

export const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT ?? 4000),
  MONGODB_URI: isTest
    ? process.env.MONGODB_URI ?? ""
    : required("MONGODB_URI", process.env.MONGODB_URI),
  JWT_SECRET: isTest
    ? process.env.JWT_SECRET ?? "test-secret-please-change-this-at-least-32"
    : validateJwtSecret(required("JWT_SECRET", process.env.JWT_SECRET)),
  ADMIN_EMAIL: isTest
    ? process.env.ADMIN_EMAIL
      ? normaliseEmail(process.env.ADMIN_EMAIL)
      : "admin@example.com"
    : normaliseEmail(required("ADMIN_EMAIL", process.env.ADMIN_EMAIL)),
  ADMIN_PASSWORD: isTest
    ? process.env.ADMIN_PASSWORD ?? "test-admin-password"
    : validateAdminPassword(required("ADMIN_PASSWORD", process.env.ADMIN_PASSWORD)),
  CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:5173",
  RUN_RETENTION_DAYS: (() => {
    const raw = process.env.RUN_RETENTION_DAYS;
    if (raw === undefined || raw === "") return 90;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
      throw new Error(`RUN_RETENTION_DAYS must be a non-negative integer (got "${raw}")`);
    }
    return n;
  })(),
} as const;

export const isProduction = isProd;
