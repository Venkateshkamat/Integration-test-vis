import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import "../test/setup";
import request from "supertest";
import type { Express } from "express";
import { UserModel } from "../models/user.model";
import { hashPassword } from "../auth/password";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  const { createApp } = await import("../app");
  app = createApp();
});

async function createUser(opts: {
  email: string;
  password: string;
  status?: "pending" | "approved" | "rejected";
  role?: "user" | "admin";
  displayName?: string;
}) {
  return UserModel.create({
    email: opts.email,
    displayName: opts.displayName ?? opts.email,
    passwordHash: await hashPassword(opts.password),
    role: opts.role ?? "user",
    status: opts.status ?? "pending",
    approvedAt: opts.status === "approved" ? new Date() : null,
  });
}

async function login(agent: request.Agent, email: string, password: string) {
  return agent.post("/api/auth/login").send({ email, password });
}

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

describe("Auth routes", () => {
  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  it("signup rejects invalid email", async () => {
    const r = await request(app).post("/api/auth/signup").send({ email: "no-at", password: "password123", displayName: "X" });
    expect(r.status).toBe(400);
  });

  it("signup rejects short password", async () => {
    const r = await request(app).post("/api/auth/signup").send({ email: "u@x.com", password: "short", displayName: "X" });
    expect(r.status).toBe(400);
  });

  it("signup succeeds and creates a pending user", async () => {
    const r = await request(app).post("/api/auth/signup").send({ email: "u@x.com", password: "password123", displayName: "User" });
    expect(r.status).toBe(201);
    expect(r.body.user.status).toBe("pending");
    expect(r.body.user.role).toBe("user");
  });

  it("signup rejects duplicate email", async () => {
    await createUser({ email: "dup@x.com", password: "password123" });
    const r = await request(app).post("/api/auth/signup").send({ email: "dup@x.com", password: "password123", displayName: "X" });
    expect(r.status).toBe(409);
  });

  it("login with unknown email fails", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: "nope@x.com", password: "password123" });
    expect(r.status).toBe(401);
  });

  it("login with bad password fails", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const r = await request(app).post("/api/auth/login").send({ email: "u@x.com", password: "wrong-password" });
    expect(r.status).toBe(401);
  });

  it("rejected user cannot log in", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "rejected" });
    const r = await request(app).post("/api/auth/login").send({ email: "u@x.com", password: "password123" });
    expect(r.status).toBe(403);
  });

  it("pending user can log in but is not approved", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "pending" });
    const agent = request.agent(app);
    const r = await login(agent, "u@x.com", "password123");
    expect(r.status).toBe(200);
    const runs = await agent.get("/api/runs");
    expect(runs.status).toBe(403);
  });

  it("approved user can access runs", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "u@x.com", "password123");
    const runs = await agent.get("/api/runs");
    expect(runs.status).toBe(200);
  });

  it("logout clears the cookie", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "u@x.com", "password123");
    await agent.post("/api/auth/logout");
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(401);
  });
});

describe("Data routes", () => {
  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  it("GET /api/runs requires auth", async () => {
    const r = await request(app).get("/api/runs");
    expect(r.status).toBe(401);
  });

  it("POST /api/results requires auth", async () => {
    const r = await request(app).post("/api/results").send(sampleBatch());
    expect(r.status).toBe(401);
  });

  it("POST /api/results works for approved users", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "u@x.com", "password123");
    const r = await agent.post("/api/results").send(sampleBatch("run-ok"));
    expect(r.status).toBe(200);
    expect(r.body.runsUpdated).toBe(1);
  });

  it("POST /api/results blocks pending users", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "pending" });
    const agent = request.agent(app);
    await login(agent, "u@x.com", "password123");
    const r = await agent.post("/api/results").send(sampleBatch("run-block"));
    expect(r.status).toBe(403);
  });

  it("accepts Authorization: Bearer token", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const login = await request(app).post("/api/auth/login").send({ email: "u@x.com", password: "password123" });
    const cookie = login.headers["set-cookie"][0];
    const token = /auth=([^;]+)/.exec(cookie)![1];
    const r = await request(app).get("/api/runs").set("Authorization", `Bearer ${token}`);
    expect(r.status).toBe(200);
  });
});

describe("Admin routes", () => {
  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  it("non-admin cannot access /api/admin/users", async () => {
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "u@x.com", "password123");
    const r = await agent.get("/api/admin/users");
    expect(r.status).toBe(403);
  });

  it("admin can list users and approve/reject", async () => {
    await createUser({ email: "admin@x.com", password: "adminpassword", role: "admin", status: "approved" });
    await createUser({ email: "pending@x.com", password: "password123", status: "pending" });
    const agent = request.agent(app);
    await login(agent, "admin@x.com", "adminpassword");

    const list = await agent.get("/api/admin/users");
    expect(list.status).toBe(200);
    expect(list.body.users.length).toBe(2);

    const pending = list.body.users.find((u: { email: string }) => u.email === "pending@x.com");
    const approve = await agent.patch(`/api/admin/users/${pending.id}`).send({ status: "approved" });
    expect(approve.status).toBe(200);
    expect(approve.body.user.status).toBe("approved");

    const reject = await agent.patch(`/api/admin/users/${pending.id}`).send({ status: "rejected" });
    expect(reject.status).toBe(200);
    expect(reject.body.user.status).toBe("rejected");
  });

  it("admin cannot delete themselves", async () => {
    const admin = await createUser({ email: "admin@x.com", password: "adminpassword", role: "admin", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "admin@x.com", "adminpassword");
    const r = await agent.delete(`/api/admin/users/${admin._id.toString()}`);
    expect(r.status).toBe(400);
  });

  it("admin cannot delete the last admin", async () => {
    const admin = await createUser({ email: "admin@x.com", password: "adminpassword", role: "admin", status: "approved" });
    const other = await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "admin@x.com", "adminpassword");
    const delOther = await agent.delete(`/api/admin/users/${other._id.toString()}`);
    expect(delOther.status).toBe(200);
    const delSelf = await agent.delete(`/api/admin/users/${admin._id.toString()}`);
    expect(delSelf.status).toBe(400);
  });

  it("admin cannot change another admin's status", async () => {
    const admin = await createUser({ email: "admin@x.com", password: "adminpassword", role: "admin", status: "approved" });
    const other = await createUser({ email: "b@x.com", password: "adminpassword", role: "admin", status: "approved" });
    const agent = request.agent(app);
    await login(agent, "admin@x.com", "adminpassword");
    const r = await agent.patch(`/api/admin/users/${other._id.toString()}`).send({ status: "rejected" });
    expect(r.status).toBe(400);
    expect(admin).toBeDefined();
  });

  it("login events are recorded and visible to admin", async () => {
    await createUser({ email: "admin@x.com", password: "adminpassword", role: "admin", status: "approved" });
    await createUser({ email: "u@x.com", password: "password123", status: "approved" });
    await request(app).post("/api/auth/login").send({ email: "u@x.com", password: "password123" });
    await request(app).post("/api/auth/login").send({ email: "u@x.com", password: "wrong-password" });

    const agent = request.agent(app);
    await login(agent, "admin@x.com", "adminpassword");
    const r = await agent.get("/api/admin/login-events");
    expect(r.status).toBe(200);
    const emails = r.body.events.map((e: { email: string }) => e.email);
    expect(emails).toContain("u@x.com");
    const success = r.body.events.find((e: { email: string; success: boolean }) => e.email === "u@x.com" && e.success);
    const failure = r.body.events.find((e: { email: string; success: boolean; reason: string }) => e.email === "u@x.com" && !e.success);
    expect(success).toBeDefined();
    expect(failure!.reason).toBe("bad_password");
  });
});
