import { describe, it, expect } from "vitest";
import "../test/setup";
import { ingestBatch } from "./ingest";
import { TestRunModel } from "../models/testRun.model";

function makeRaw(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    timestamp: "2026-04-19T12:00:00.000Z",
    run_id: "run-1",
    chip: "QS127s",
    step: "flash",
    status: "success",
    error: null,
    stdout: "",
    duration_s: 1.5,
    ...overrides,
  };
}

describe("ingestBatch", () => {
  it("rejects non-array body", async () => {
    await expect(ingestBatch({} as unknown)).rejects.toThrow(/must be a JSON array/);
  });

  it("rejects empty array", async () => {
    await expect(ingestBatch([])).rejects.toThrow(/empty/);
  });

  it("rejects invalid step shape", async () => {
    await expect(ingestBatch([{ run_id: "x" }])).rejects.toThrow(/invalid step/);
  });

  it("creates a TestRun doc with recomputed aggregates", async () => {
    const summary = await ingestBatch([
      makeRaw({ timestamp: "2026-04-19T12:00:00.000Z", step: "a", status: "success", duration_s: 2 }),
      makeRaw({ timestamp: "2026-04-19T12:00:05.000Z", step: "b", status: "failure", duration_s: 3, error: "boom" }),
      makeRaw({ timestamp: "2026-04-19T12:00:10.000Z", chip: null, step: "c", status: "success", duration_s: 1 }),
    ]);

    expect(summary.runsUpdated).toBe(1);
    expect(summary.totalStepsAdded).toBe(3);

    const doc = await TestRunModel.findOne({ runId: "run-1" }).lean().exec();
    expect(doc).not.toBeNull();
    expect(doc!.status).toBe("failure");
    expect(doc!.counts).toMatchObject({ success: 2, failure: 1, total: 3 });
    expect(doc!.chips).toEqual(["QS127s"]);
    expect(doc!.steps).toHaveLength(3);
    expect(doc!.totalDurationS).toBeGreaterThan(0);
  });

  it("upserts and merges steps idempotently", async () => {
    const batch = [
      makeRaw({ timestamp: "2026-04-19T12:00:00.000Z", step: "a", status: "success" }),
      makeRaw({ timestamp: "2026-04-19T12:00:05.000Z", step: "b", status: "success" }),
    ];
    await ingestBatch(batch);
    const second = await ingestBatch([
      ...batch,
      makeRaw({ timestamp: "2026-04-19T12:00:10.000Z", step: "c", status: "failure" }),
    ]);

    expect(second.totalStepsAdded).toBe(1);
    const doc = await TestRunModel.findOne({ runId: "run-1" }).lean().exec();
    expect(doc!.steps).toHaveLength(3);
    expect(doc!.status).toBe("failure");
  });

  it("splits a batch across multiple run_ids", async () => {
    const summary = await ingestBatch([
      makeRaw({ run_id: "r1", step: "a" }),
      makeRaw({ run_id: "r2", step: "a" }),
      makeRaw({ run_id: "r2", step: "b", status: "failure", duration_s: 1, timestamp: "2026-04-19T12:00:05.000Z" }),
    ]);
    expect(summary.runsUpdated).toBe(2);
    const r2 = await TestRunModel.findOne({ runId: "r2" }).lean().exec();
    expect(r2!.status).toBe("failure");
    expect(r2!.counts.total).toBe(2);
  });

  it("rejects oversized stdout", async () => {
    await expect(
      ingestBatch([makeRaw({ stdout: "x".repeat(500_001) })]),
    ).rejects.toThrow(/stdout/);
  });

  it("serializes concurrent ingests for the same run_id without losing steps", async () => {
    const a = ingestBatch([
      makeRaw({ timestamp: "2026-04-19T12:00:00.000Z", step: "a" }),
      makeRaw({ timestamp: "2026-04-19T12:00:05.000Z", step: "b" }),
    ]);
    const b = ingestBatch([
      makeRaw({ timestamp: "2026-04-19T12:00:10.000Z", step: "c" }),
      makeRaw({ timestamp: "2026-04-19T12:00:15.000Z", step: "d" }),
    ]);
    await Promise.all([a, b]);
    const doc = await TestRunModel.findOne({ runId: "run-1" }).lean().exec();
    expect(doc!.steps).toHaveLength(4);
    const steps = doc!.steps.map((s) => s.step).sort();
    expect(steps).toEqual(["a", "b", "c", "d"]);
  });
});
