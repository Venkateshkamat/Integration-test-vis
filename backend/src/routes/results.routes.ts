import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, requireApproved } from "../middleware/auth";
import { asyncHandler } from "../middleware/asyncHandler";
import { ingestBatch } from "../services/ingest";

const ingestLimiter = rateLimit({
  windowMs: 60_000,
  limit: 240,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "rate limit exceeded on /api/results" },
});

export const resultsRouter = Router();

resultsRouter.post(
  "/",
  ingestLimiter,
  requireAuth,
  requireApproved,
  asyncHandler(async (req, res) => {
    const summary = await ingestBatch(req.body);
    res.status(200).json(summary);
  }),
);
