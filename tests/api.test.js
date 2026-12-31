import { jest, describe, test, expect, afterAll } from "@jest/globals";
import request from "supertest";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../server/app.js";

const db = new PrismaClient();
const app = createApp(db);
const tag = Date.now().toString(36);
const password = "TestingPass123!";
let agent, other, patientId, visit, invoice;
async function register(suffix) {
  const a = request.agent(app);
  const r = await a
    .post("/api/auth/register")
    .send({
      name: "Synthetic Test " + suffix,
      email: tag + suffix + "@example.test",
      password,
    });
  expect(r.status).toBe(201);
  return [a, r.body];
}
afterAll(async () => {
  await db.$disconnect();
});
describe("healthcare API", () => {
  test("requires authentication and blocks cross-origin mutations", async () => {
    expect((await request(app).get("/api/records")).status).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/auth/logout")
          .set("Origin", "https://evil.example")
      ).status,
    ).toBe(403);
  });
  test("registers synthetic patients and enforces roles", async () => {
    let u;
    [agent, u] = await register("a");
    patientId = u.id;
    [other] = await register("b");
    expect((await agent.get("/api/admin/overview")).status).toBe(403);
    expect(
      (await agent.patch("/api/me").send({ name: "Updated Test" })).status,
    ).toBe(200);
  });
  test("reserves a slot atomically and protects consultations", async () => {
    const directory = await request(app).get("/api/directory?kind=doctors");
    const provider = directory.body.doctors[0];
    const slots = await request(app).get(
      "/api/providers/" + provider.id + "/slots",
    );
    const slotId = slots.body[0].id;
    const results = await Promise.all([
      agent.post("/api/appointments").send({ slotId }),
      other.post("/api/appointments").send({ slotId }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    visit = results.find((r) => r.status === 201).body;
    const outsider = visit.patientId === patientId ? other : agent;
    expect(
      (await outsider.get("/api/appointments/" + visit.id + "/messages"))
        .status,
    ).toBe(404);
  });
  test("supports private records and wellness", async () => {
    const r = await agent
      .post("/api/records")
      .field("title", "Synthetic report")
      .field("type", "REPORT")
      .field("notes", "Demo only");
    expect(r.status).toBe(201);
    expect(
      (await other.get("/api/records")).body.some((x) => x.id === r.body.id),
    ).toBe(false);
    expect(
      (
        await agent
          .post("/api/wellness")
          .send({ score: 4, text: "Synthetic journal" })
      ).status,
    ).toBe(201);
    expect(
      (await agent.get("/api/wellness")).body.moods.length,
    ).toBeGreaterThan(0);
  });
  test("creates orders and invoices and books a lab", async () => {
    const d = await request(app).get("/api/directory?kind=all");
    const product = d.body.products.find((x) => !x.requiresRx);
    const order = await agent
      .post("/api/orders")
      .send({ items: [{ productId: product.id, quantity: 1 }] });
    expect(order.status).toBe(201);
    invoice = order.body.invoice;
    const pay = await agent.post("/api/payments/" + invoice.id).send({});
    expect(pay.status).toBe(200);
    expect(pay.body.mode).toBe("local-simulation");
    const lab = await agent
      .post("/api/labs/book")
      .send({
        testId: d.body.tests[0].id,
        collection: "HOME",
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(lab.status).toBe(201);
  });
  test("creates support tickets and signs out", async () => {
    expect(
      (
        await agent
          .post("/api/support")
          .send({ subject: "Test", message: "Synthetic feedback" })
      ).status,
    ).toBe(201);
    expect((await agent.post("/api/auth/logout").send({})).status).toBe(200);
    expect((await agent.get("/api/me")).status).toBe(401);
  });
});
