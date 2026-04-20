import { Router } from "express";
import type { FilterQuery } from "mongoose";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { requireAuth, requireApproved } from "../middleware/auth";
import { TestRunModel, type TestRun } from "../models/testRun.model";

const MAX_LIMIT = 200;

function parseDate(value: unknown, field: string): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new HttpError(400, `invalid ${field}`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `invalid ${field}`);
  return d;
}

function parseIntParam(value: unknown, fallback: number, min: number, max: number): number {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const runsRouter = Router();

runsRouter.use(requireAuth, requireApproved);

runsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { chip, status, step, q } = req.query;
    const from = parseDate(req.query.from, "from");
    const to = parseDate(req.query.to, "to");
    const limit = parseIntParam(req.query.limit, 25, 1, MAX_LIMIT);
    const page = parseIntParam(req.query.page, 1, 1, 100_000);

    const filter: FilterQuery<TestRun> = {};
    if (typeof chip === "string" && chip) filter.chips = chip;
    if (status === "success" || status === "failure") filter.status = status;
    if (typeof step === "string" && step) filter["steps.step"] = step;
    if (typeof q === "string" && q) {
      filter.runId = { $regex: escapeRegex(q), $options: "i" };
    }
    if (from || to) {
      filter.startedAt = {};
      if (from) filter.startedAt.$gte = from;
      if (to) filter.startedAt.$lte = to;
    }

    const [items, total] = await Promise.all([
      TestRunModel.find(filter)
        .select("-steps.stdout -steps.error")
        .sort({ startedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      TestRunModel.countDocuments(filter).exec(),
    ]);

    res.json({ items, total, page, limit });
  }),
);

runsRouter.get(
  "/:runId",
  asyncHandler(async (req, res) => {
    const { runId } = req.params;
    if (!runId || runId.length > 200) throw new HttpError(400, "invalid runId");
    const doc = await TestRunModel.findOne({ runId }).lean().exec();
    if (!doc) throw new HttpError(404, "run not found");
    res.json(doc);
  }),
);
