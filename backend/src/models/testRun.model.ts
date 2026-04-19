import { Schema, model, HydratedDocument } from "mongoose";
import { env } from "../config/env";

export interface Step {
  timestamp: Date;
  chip: string | null;
  step: string;
  status: "success" | "failure";
  error: string | null;
  stdout: string;
  durationS: number;
}

export interface TestRun {
  runId: string;
  startedAt: Date;
  finishedAt: Date;
  totalDurationS: number;
  chips: string[];
  counts: { success: number; failure: number; total: number };
  status: "success" | "failure";
  steps: Step[];
}

const stepSchema = new Schema<Step>(
  {
    timestamp: { type: Date, required: true },
    chip: { type: String, default: null },
    step: { type: String, required: true },
    status: { type: String, enum: ["success", "failure"], required: true },
    error: { type: String, default: null },
    stdout: { type: String, default: "" },
    durationS: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const testRunSchema = new Schema<TestRun>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },
    totalDurationS: { type: Number, required: true, min: 0 },
    chips: { type: [String], default: [], index: true },
    counts: {
      success: { type: Number, required: true, min: 0 },
      failure: { type: Number, required: true, min: 0 },
      total: { type: Number, required: true, min: 0 },
    },
    status: { type: String, enum: ["success", "failure"], required: true, index: true },
    steps: { type: [stepSchema], default: [] },
  },
  { timestamps: true },
);

testRunSchema.index({ "steps.step": 1 });

const retentionSeconds = env.RUN_RETENTION_DAYS * 24 * 60 * 60;
if (retentionSeconds > 0) {
  testRunSchema.index({ startedAt: 1 }, { expireAfterSeconds: retentionSeconds });
} else {
  testRunSchema.index({ startedAt: 1 });
}

export type TestRunDoc = HydratedDocument<TestRun>;

export const TestRunModel = model<TestRun>("TestRun", testRunSchema);
