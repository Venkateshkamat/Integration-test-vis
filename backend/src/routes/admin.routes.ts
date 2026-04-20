import { Router } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { HttpError } from "../middleware/errorHandler";
import { UserModel, toPublicUser, type UserStatus } from "../models/user.model";
import { LoginEventModel } from "../models/loginEvent.model";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

function parseObjectId(id: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(400, "invalid user id");
  return new Types.ObjectId(id);
}

adminRouter.get(
  "/users",
  asyncHandler(async (_req, res) => {
    const users = await UserModel.find().sort({ createdAt: -1 }).lean().exec();
    res.json({ users: users.map((u) => toPublicUser({ ...u, _id: u._id })) });
  }),
);

adminRouter.patch(
  "/users/:id",
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id);
    const requestedStatus = req.body?.status;
    if (requestedStatus !== "approved" && requestedStatus !== "rejected") {
      throw new HttpError(400, "status must be 'approved' or 'rejected'");
    }
    const target = await UserModel.findById(id).exec();
    if (!target) throw new HttpError(404, "user not found");
    if (target.role === "admin") throw new HttpError(400, "cannot change an admin's status");

    target.status = requestedStatus as UserStatus;
    target.approvedAt = requestedStatus === "approved" ? new Date() : null;
    target.approvedBy = requestedStatus === "approved" ? req.user!._id : null;
    await target.save();

    res.json({ user: toPublicUser(target) });
  }),
);

adminRouter.delete(
  "/users/:id",
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id);
    if (req.user!._id.equals(id)) throw new HttpError(400, "cannot delete yourself");

    const target = await UserModel.findById(id).exec();
    if (!target) throw new HttpError(404, "user not found");

    if (target.role === "admin") {
      const adminCount = await UserModel.countDocuments({ role: "admin" }).exec();
      if (adminCount <= 1) throw new HttpError(400, "cannot delete the last admin");
    }

    await target.deleteOne();
    res.json({ ok: true });
  }),
);

adminRouter.get(
  "/login-events",
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 500) : 100;
    const events = await LoginEventModel.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
    res.json({
      events: events.map((e) => ({
        id: e._id.toString(),
        userId: e.userId ? e.userId.toString() : null,
        email: e.email,
        success: e.success,
        reason: e.reason,
        ip: e.ip,
        userAgent: e.userAgent,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  }),
);
