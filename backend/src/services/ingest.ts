import { TestRunModel, type Step } from "../models/testRun.model";
import { HttpError } from "../middleware/errorHandler";
import { withRunLock } from "./runLock";

export interface RawStep {
  timestamp: string;
  run_id: string;
  chip: string | null;
  step: string;
  status: "success" | "failure";
  error: string | null;
  stdout: string;
  duration_s: number;
}

const MAX_ITEMS_PER_REQUEST = 10_000;
const MAX_STEP_FIELD_CHARS = 500_000;

function isRawStep(x: unknown): x is RawStep {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  const tsOk = typeof o.timestamp === "string" && !Number.isNaN(Date.parse(o.timestamp));
  const runOk = typeof o.run_id === "string" && o.run_id.length > 0 && o.run_id.length <= 200;
  const chipOk = o.chip === null || typeof o.chip === "string";
  const stepOk = typeof o.step === "string" && o.step.length > 0 && o.step.length <= 500;
  const statusOk = o.status === "success" || o.status === "failure";
  const errorOk = o.error === null || typeof o.error === "string";
  const stdoutOk = typeof o.stdout === "string";
  const durOk = typeof o.duration_s === "number" && Number.isFinite(o.duration_s) && o.duration_s >= 0;
  return tsOk && runOk && chipOk && stepOk && statusOk && errorOk && stdoutOk && durOk;
}

function validateBatch(body: unknown): RawStep[] {
  if (!Array.isArray(body)) {
    throw new HttpError(400, "request body must be a JSON array of step objects");
  }
  if (body.length === 0) {
    throw new HttpError(400, "request body array is empty");
  }
  if (body.length > MAX_ITEMS_PER_REQUEST) {
    throw new HttpError(413, `request has too many items (max ${MAX_ITEMS_PER_REQUEST})`);
  }
  const out: RawStep[] = [];
  for (let i = 0; i < body.length; i++) {
    const item = body[i];
    if (!isRawStep(item)) {
      throw new HttpError(400, `invalid step at index ${i}`);
    }
    if (item.stdout.length > MAX_STEP_FIELD_CHARS) {
      throw new HttpError(413, `stdout at index ${i} exceeds ${MAX_STEP_FIELD_CHARS} chars`);
    }
    if (item.error && item.error.length > MAX_STEP_FIELD_CHARS) {
      throw new HttpError(413, `error at index ${i} exceeds ${MAX_STEP_FIELD_CHARS} chars`);
    }
    out.push(item);
  }
  return out;
}

function toStep(raw: RawStep): Step {
  return {
    timestamp: new Date(raw.timestamp),
    chip: raw.chip,
    step: raw.step,
    status: raw.status,
    error: raw.error,
    stdout: raw.stdout,
    durationS: raw.duration_s,
  };
}

export interface IngestResult {
  runId: string;
  stepsAdded: number;
  totalSteps: number;
  status: "success" | "failure";
}

export interface IngestSummary {
  runsUpdated: number;
  totalStepsAdded: number;
  results: IngestResult[];
}

export async function ingestBatch(body: unknown): Promise<IngestSummary> {
  const validated = validateBatch(body);

  const byRun = new Map<string, RawStep[]>();
  for (const raw of validated) {
    const list = byRun.get(raw.run_id);
    if (list) list.push(raw);
    else byRun.set(raw.run_id, [raw]);
  }

  const results: IngestResult[] = [];
  let totalAdded = 0;

  for (const [runId, items] of byRun) {
    const result = await withRunLock(runId, () => upsertRun(runId, items));
    totalAdded += result.stepsAdded;
    results.push(result);
  }

  return {
    runsUpdated: results.length,
    totalStepsAdded: totalAdded,
    results,
  };
}

async function upsertRun(runId: string, items: RawStep[]): Promise<IngestResult> {
  const existing = await TestRunModel.findOne({ runId }).exec();
  const existingSteps: Step[] = existing?.steps ?? [];

  const seen = new Set<string>(
    existingSteps.map((s) => `${s.timestamp.toISOString()}|${s.step}|${s.chip ?? ""}`),
  );
  const newSteps: Step[] = [];
  for (const raw of items) {
    const key = `${new Date(raw.timestamp).toISOString()}|${raw.step}|${raw.chip ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    newSteps.push(toStep(raw));
  }

  const mergedSteps: Step[] = [...existingSteps, ...newSteps].sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
  );

  let successCount = 0;
  let failureCount = 0;
  const chipSet = new Set<string>();
  for (const s of mergedSteps) {
    if (s.status === "success") successCount++;
    else failureCount++;
    if (s.chip) chipSet.add(s.chip);
  }

  const first = mergedSteps[0];
  const last = mergedSteps[mergedSteps.length - 1];
  const startedAt = first.timestamp;
  const finishedAt = new Date(last.timestamp.getTime() + (last.durationS ?? 0) * 1000);
  const totalDurationS = (finishedAt.getTime() - startedAt.getTime()) / 1000;
  const status: "success" | "failure" = failureCount > 0 ? "failure" : "success";

  await TestRunModel.updateOne(
    { runId },
    {
      $set: {
        runId,
        startedAt,
        finishedAt,
        totalDurationS,
        chips: Array.from(chipSet).sort(),
        counts: { success: successCount, failure: failureCount, total: mergedSteps.length },
        status,
        steps: mergedSteps,
      },
    },
    { upsert: true },
  ).exec();

  return {
    runId,
    stepsAdded: newSteps.length,
    totalSteps: mergedSteps.length,
    status,
  };
}
