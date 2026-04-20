import { UserModel } from "../models/user.model";
import { hashPassword } from "./password";
import { env } from "../config/env";
import { logger } from "../config/logger";

export async function seedAdmin(): Promise<void> {
  const existingAdmin = await UserModel.findOne({ role: "admin" }).exec();
  if (existingAdmin) {
    logger.info({ email: existingAdmin.email }, "admin already exists; skipping seed");
    return;
  }
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  await UserModel.create({
    email: env.ADMIN_EMAIL,
    displayName: "Admin",
    passwordHash,
    role: "admin",
    status: "approved",
    approvedAt: new Date(),
    approvedBy: null,
  });
  logger.warn({ email: env.ADMIN_EMAIL }, "seeded initial admin account");
}
