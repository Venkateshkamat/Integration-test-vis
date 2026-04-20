import { createApp } from "./app";
import { connectDb, disconnectDb } from "./db";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { TestRunModel } from "./models/testRun.model";
import { UserModel } from "./models/user.model";
import { LoginEventModel } from "./models/loginEvent.model";
import { seedAdmin } from "./auth/seedAdmin";

async function main(): Promise<void> {
  await connectDb();
  await Promise.all([
    TestRunModel.syncIndexes(),
    UserModel.syncIndexes(),
    LoginEventModel.syncIndexes(),
  ]);
  logger.info(
    { retentionDays: env.RUN_RETENTION_DAYS },
    env.RUN_RETENTION_DAYS > 0 ? "ttl index active" : "ttl disabled (retention=0)",
  );
  await seedAdmin();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "server listening");
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "shutting down");
    server.close(() => logger.info("http server closed"));
    try {
      await disconnectDb();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.error({ err }, "fatal startup error");
  process.exit(1);
});
