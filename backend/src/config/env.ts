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

const MIN_KEY_LENGTH = 24;
function validateApiKey(value: string): string {
  if (isProd && value.length < MIN_KEY_LENGTH) {
    throw new Error(
      `INGEST_API_KEY must be at least ${MIN_KEY_LENGTH} characters in production (got ${value.length})`,
    );
  }
  return value;
}

export const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT ?? 4000),
  MONGODB_URI: isTest
    ? process.env.MONGODB_URI ?? ""
    : required("MONGODB_URI", process.env.MONGODB_URI),
  INGEST_API_KEY: isTest
    ? process.env.INGEST_API_KEY ?? "test-key"
    : validateApiKey(required("INGEST_API_KEY", process.env.INGEST_API_KEY)),
  CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:5173",
  RUN_RETENTION_DAYS: (() => {
    const raw = process.env.RUN_RETENTION_DAYS;
    if (raw === undefined || raw === "") return 60;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
      throw new Error(`RUN_RETENTION_DAYS must be a non-negative integer (got "${raw}")`);
    }
    return n;
  })(),
} as const;

export const isProduction = isProd;
