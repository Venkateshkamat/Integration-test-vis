import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth, requireApproved } from "../middleware/auth";
import { TestRunModel } from "../models/testRun.model";

export const statsRouter = Router();

statsRouter.use(requireAuth, requireApproved);

statsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [runsOverTime, failureRateByChip, avgDurationByStep] = await Promise.all([
      TestRunModel.aggregate([
        { $match: { startedAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$startedAt" } },
            success: { $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] } },
            failure: { $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: "$_id", success: 1, failure: 1 } },
      ]),
      TestRunModel.aggregate([
        { $unwind: "$steps" },
        { $match: { "steps.chip": { $ne: null } } },
        {
          $group: {
            _id: "$steps.chip",
            total: { $sum: 1 },
            failures: { $sum: { $cond: [{ $eq: ["$steps.status", "failure"] }, 1, 0] } },
          },
        },
        {
          $project: {
            _id: 0,
            chip: "$_id",
            total: 1,
            failures: 1,
            failureRate: {
              $cond: [{ $eq: ["$total", 0] }, 0, { $divide: ["$failures", "$total"] }],
            },
          },
        },
        { $sort: { failureRate: -1, chip: 1 } },
      ]),
      TestRunModel.aggregate([
        { $unwind: "$steps" },
        {
          $group: {
            _id: "$steps.step",
            avgDurationS: { $avg: "$steps.durationS" },
            runs: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            step: "$_id",
            avgDurationS: { $round: ["$avgDurationS", 3] },
            runs: 1,
          },
        },
        { $sort: { avgDurationS: -1 } },
        { $limit: 20 },
      ]),
    ]);

    res.json({ runsOverTime, failureRateByChip, avgDurationByStep });
  }),
);
