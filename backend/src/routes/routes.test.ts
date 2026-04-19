import { describe, it, expect, beforeAll } from "vitest";
import "../test/setup";
import request from "supertest";
import type { Express } from "express";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.INGEST_API_KEY = "test-key";
  const { createApp } = await import("../app");
  app = createApp();
});

function sampleBatch(runId = "run-a") {
  return [
    {
      timestamp: "2026-04-19T12:00:00.000Z",
      run_id: runId,
      chip: "QS127s",
      step: "flash",
      status: "success",
      error: null,
      stdout: "ok",
      duration_s: 2,
    },
    {
      timestamp: "2026-04-19T12:00:05.000Z",
      run_id: runId,
      chip: "QS127s",
      step: "test",
      status: "failure",
      error: "boom",
      stdout: "",
      duration_s: 3,
    },
  ];
}

describe("API routes", () => {
  it("rejects POST /api/results without api key", async () => {
    const res = await request(app).post("/api/results").send(sampleBatch());
    expect(res.status).toBe(401);
  });

  it("accepts ingestion with valid api key", async () => {
    const res = await request(app)
      .post("/api/results")
      .set("x-api-key", "test-key")
      .send(sampleBatch());
    expect(res.status).toBe(200);
    expect(res.body.runsUpdated).toBe(1);
  });

  it("lists runs via GET /api/runs without stdout", async () => {
    await request(app).post("/api/results").set("x-api-key", "test-key").send(sampleBatch("run-list"));
    const res = await request(app).get("/api/runs");
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) {
      for (const step of item.steps ?? []) {
        expect(step.stdout).toBeUndefined();
      }
    }
  });

  it("filters runs by status", async () => {
    await request(app).post("/api/results").set("x-api-key", "test-key").send(sampleBatch("run-fail"));
    const res = await request(app).get("/api/runs?status=failure");
    expect(res.status).toBe(200);
    expect(res.body.items.every((r: { status: string }) => r.status === "failure")).toBe(true);
  });

  it("returns full run with stdout from GET /api/runs/:runId", async () => {
    await request(app).post("/api/results").set("x-api-key", "test-key").send(sampleBatch("run-detail"));
    const res = await request(app).get("/api/runs/run-detail");
    expect(res.status).toBe(200);
    expect(res.body.runId).toBe("run-detail");
    expect(res.body.steps[0].stdout).toBe("ok");
  });

  it("computes aggregations from GET /api/stats", async () => {
    await request(app).post("/api/results").set("x-api-key", "test-key").send(sampleBatch("run-stats"));
    const res = await request(app).get("/api/stats");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.runsOverTime)).toBe(true);
    expect(Array.isArray(res.body.failureRateByChip)).toBe(true);
    expect(Array.isArray(res.body.avgDurationByStep)).toBe(true);
  });
});
