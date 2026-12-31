import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { routes } from "./routes.js";
import { readToken, cookieToken } from "./security.js";
import { apiSpec } from "./swagger.js";

export function createApp(db) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy:
        process.env.NODE_ENV === "production" ? { directives: { scriptSrc: ["'self'", "https://checkout.razorpay.com"], frameSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"], connectSrc: ["'self'", "https://*.razorpay.com"] } } : false,
    }),
  );
  app.use(express.json({ limit: "64kb" }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 300,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    }),
  );
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    // Same-origin checks protect cookie-authenticated state changes.
    const origin = req.headers.origin;
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && origin) {
      try {
        if (new URL(origin).host !== req.headers.host)
          return res.status(403).json({ error: "Origin denied." });
      } catch {
        return res.status(403).json({ error: "Origin denied." });
      }
    }
    next();
  });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/openapi.json", (_req, res) => res.json(apiSpec));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(apiSpec));
  app.use("/api", routes(db));
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Endpoint not found." }),
  );
  app.use((err, _req, res, _next) => {
    let status = err.status || 500;
    let message = err.status ? err.message : "An unexpected error occurred.";
    if (err.code === "P2002") {
      status = 409;
      message = "This value already exists.";
    }
    if (err.code === "P2025") {
      status = 404;
      message = "Resource not found.";
    }
    if (err.code === "LIMIT_FILE_SIZE") {
      status = 413;
      message = "File exceeds 2 MB.";
    }
    if (status === 500) console.error(err);
    res.status(status).json({ error: message });
  });
  return app;
}
export function attachSockets(io, db) {
  io.use(async (socket, next) => {
    try {
      const userId = readToken(
        cookieToken(socket.handshake.headers.cookie) || "",
      );
      if (!userId || !(await db.user.findUnique({ where: { id: userId } })))
        return next(new Error("Unauthorized"));
      socket.userId = userId;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    socket.on("join", async (visitId, ack = () => {}) => {
      if (typeof visitId !== "string" || visitId.length > 100)
        return ack(false);
      const v = await db.appointment
        .findUnique({ where: { id: visitId } })
        .catch(() => null);
      if (
        !v ||
        ![v.patientId, v.providerId].includes(socket.userId) ||
        v.status !== "BOOKED"
      )
        return ack(false);
      socket.join("visit:" + visitId);
      ack(true);
    });
    socket.on("signal", async ({ visitId, signal } = {}) => {
      if (
        typeof visitId !== "string" ||
        !socket.rooms.has("visit:" + visitId) ||
        JSON.stringify(signal || {}).length > 20000
      )
        return;
      const v = await db.appointment
        .findUnique({ where: { id: visitId } })
        .catch(() => null);
      if (
        v?.status === "BOOKED" &&
        [v.patientId, v.providerId].includes(socket.userId)
      )
        socket.to("visit:" + visitId).emit("signal", { signal });
    });
  });
}
