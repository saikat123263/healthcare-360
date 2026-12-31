import express from "express";
import { z } from "zod";
import crypto from "node:crypto";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import {
  auth,
  roles,
  hashPassword,
  checkPassword,
  publicUser,
  sessionCookie,
  tokenHash,
  fail,
} from "./security.js";

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
const parse = (schema, value) => {
  const r = schema.safeParse(value);
  if (!r.success)
    throw fail(400, r.error.issues.map((x) => x.message).join("; "));
  return r.data;
};
const str = z.string().trim().min(1).max(500);
const password = z.string().min(8).max(72);
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((x) => x.toLowerCase());
const id = z.string().min(1).max(100);
const date = z
  .string()
  .datetime()
  .transform((x) => new Date(x));
const providers = ["DOCTOR", "THERAPIST", "DENTIST"];
const recordSelect = {
  id: true,
  patientId: true,
  appointmentId: true,
  type: true,
  title: true,
  notes: true,
  mime: true,
  createdAt: true,
};
const visitInclude = {
  slot: true,
  provider: { select: publicUser },
  patient: { select: publicUser },
};
const notice = (db, userId, text) =>
  db.notification.create({ data: { userId, text } });

export function routes(db) {
  const r = express.Router();
  const signed = auth(db);
  const patient = roles("PATIENT");
  const admin = roles("ADMIN");
  const loginLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  });
  r.post(
    "/auth/register",
    loginLimit,
    wrap(async (req, res) => {
      const b = parse(z.object({ name: str, email, password }), req.body);
      const user = await db.user.create({
        data: {
          name: b.name,
          email: b.email,
          passwordHash: await hashPassword(b.password),
        },
        select: publicUser,
      });
      sessionCookie(res, user);
      res.status(201).json(user);
    }),
  );
  r.post(
    "/auth/login",
    loginLimit,
    wrap(async (req, res) => {
      const b = parse(
        z.object({ email, password: z.string().max(72) }),
        req.body,
      );
      const user = await db.user.findUnique({ where: { email: b.email } });
      if (!user || !(await checkPassword(b.password, user.passwordHash)))
        throw fail(401, "Invalid email or password.");
      sessionCookie(res, user);
      const { passwordHash, ...safe } = user;
      res.json(safe);
    }),
  );
  r.post("/auth/logout", (req, res) => {
    res.clearCookie("hc_session", { path: "/" });
    res.json({ ok: true });
  });
  r.post(
    "/auth/reset-request",
    loginLimit,
    wrap(async (req, res) => {
      const b = parse(z.object({ email }), req.body);
      const user = await db.user.findUnique({ where: { email: b.email } });
      let demoToken;
      if (user) {
        const token = crypto.randomBytes(32).toString("hex");
        await db.resetToken.create({
          data: {
            userId: user.id,
            hash: tokenHash(token),
            expiresAt: new Date(Date.now() + 15 * 60000),
          },
        });
        if (process.env.NODE_ENV !== "production") demoToken = token;
        // Production requires a configured transactional email provider.
      }
      res.json({
        message: "If the account exists, reset instructions are available.",
        ...(demoToken && { demoToken }),
      });
    }),
  );
  r.post(
    "/auth/reset",
    loginLimit,
    wrap(async (req, res) => {
      const b = parse(
        z.object({ token: z.string().length(64), password }),
        req.body,
      );
      const hash = tokenHash(b.token);
      const row = await db.resetToken.findUnique({ where: { hash } });
      if (!row || row.expiresAt < new Date())
        throw fail(400, "Reset token is invalid or expired.");
      await db.$transaction([
        db.user.update({
          where: { id: row.userId },
          data: { passwordHash: await hashPassword(b.password) },
        }),
        db.resetToken.deleteMany({ where: { userId: row.userId } }),
      ]);
      res.json({ ok: true });
    }),
  );
  r.get("/me", signed, (req, res) => res.json(req.user));
  r.patch(
    "/me",
    signed,
    wrap(async (req, res) => {
      const b = parse(
        z.object({ name: str, bio: z.string().max(1000).optional() }),
        req.body,
      );
      res.json(
        await db.user.update({
          where: { id: req.user.id },
          data: b,
          select: publicUser,
        }),
      );
    }),
  );
  r.get(
    "/directory",
    wrap(async (req, res) => {
      const q = String(req.query.q || "").slice(0, 100);
      const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
      const kind = String(req.query.kind || "all");
      const where = {
        role: { in: providers },
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { specialty: { contains: q, mode: "insensitive" } },
        ],
      };
      const [doctors, hospitals, products, tests, articles] = await Promise.all(
        [
          kind === "all" || kind === "doctors"
            ? db.user.findMany({
                where,
                select: publicUser,
                skip: (page - 1) * 12,
                take: 12,
                orderBy: { name: "asc" },
              })
            : [],
          kind === "all" || kind === "hospitals"
            ? db.hospital.findMany({
                where: {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { city: { contains: q, mode: "insensitive" } },
                  ],
                },
                include: { departments: true },
                take: 12,
              })
            : [],
          kind === "all" || kind === "pharmacy"
            ? db.product.findMany({
                where: { name: { contains: q, mode: "insensitive" } },
                take: 30,
              })
            : [],
          kind === "all" || kind === "labs"
            ? db.labTest.findMany({
                where: { name: { contains: q, mode: "insensitive" } },
                take: 30,
              })
            : [],
          kind === "all" || kind === "library"
            ? db.article.findMany({
                where: {
                  published: true,
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { category: { contains: q, mode: "insensitive" } },
                  ],
                },
                take: 30,
              })
            : [],
        ],
      );
      res.json({ doctors, hospitals, products, tests, articles, page });
    }),
  );
  r.get(
    "/providers/:id/slots",
    wrap(async (req, res) => {
      res.json(
        await db.slot.findMany({
          where: {
            providerId: req.params.id,
            booked: false,
            startsAt: { gt: new Date() },
          },
          orderBy: { startsAt: "asc" },
          take: 30,
        }),
      );
    }),
  );
  r.post(
    "/availability",
    signed,
    roles(...providers),
    wrap(async (req, res) => {
      const b = parse(z.object({ startsAt: date }), req.body);
      if (b.startsAt <= new Date()) throw fail(400, "Choose a future time.");
      res
        .status(201)
        .json(
          await db.slot.create({
            data: { providerId: req.user.id, startsAt: b.startsAt },
          }),
        );
    }),
  );
  r.get(
    "/appointments",
    signed,
    wrap(async (req, res) => {
      const where =
        req.user.role === "ADMIN"
          ? {}
          : req.user.role === "PATIENT"
            ? { patientId: req.user.id }
            : req.user.role === "RECEPTIONIST"
              ? { provider: { hospitalId: req.user.hospitalId || "__none__" } }
              : { providerId: req.user.id };
      res.json(
        await db.appointment.findMany({
          where,
          include: visitInclude,
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      );
    }),
  );
  r.post(
    "/appointments",
    signed,
    patient,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          slotId: id,
          mode: z.enum(["IN_PERSON", "VIDEO"]).default("IN_PERSON"),
        }),
        req.body,
      );
      const visit = await db.$transaction(async (tx) => {
        const slot = await tx.slot.findUnique({ where: { id: b.slotId } });
        if (!slot || slot.startsAt <= new Date())
          throw fail(409, "Time is unavailable.");
        const claim = await tx.slot.updateMany({
          where: { id: slot.id, booked: false },
          data: { booked: true },
        });
        if (!claim.count) throw fail(409, "Time is already booked.");
        const v = await tx.appointment.create({
          data: {
            patientId: req.user.id,
            providerId: slot.providerId,
            slotId: slot.id,
            mode: b.mode,
          },
          include: visitInclude,
        });
        await notice(
          tx,
          req.user.id,
          "Appointment booked for " + slot.startsAt.toISOString(),
        );
        await notice(tx, slot.providerId, "A new appointment was booked.");
        return v;
      });
      res.status(201).json(visit);
    }),
  );
  r.patch(
    "/appointments/:id",
    signed,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          action: z.enum(["cancel", "reschedule", "complete"]),
          slotId: id.optional(),
        }),
        req.body,
      );
      const result = await db.$transaction(async (tx) => {
        const v = await tx.appointment.findUnique({
          where: { id: req.params.id },
        });
        if (
          !v ||
          (v.patientId !== req.user.id &&
            v.providerId !== req.user.id &&
            req.user.role !== "ADMIN")
        )
          throw fail(404, "Appointment not found.");
        if (v.status !== "BOOKED")
          throw fail(409, "Appointment is no longer active.");
        if (
          b.action === "complete" &&
          v.providerId !== req.user.id &&
          req.user.role !== "ADMIN"
        )
          throw fail(403, "Permission denied.");
        const claim = await tx.appointment.updateMany({
          where: { id: v.id, status: "BOOKED", slotId: v.slotId },
          data: {
            status:
              b.action === "cancel"
                ? "CANCELLED"
                : b.action === "complete"
                  ? "COMPLETED"
                  : "BOOKED",
          },
        });
        if (!claim.count) throw fail(409, "Appointment changed.");
        if (b.action === "reschedule") {
          const s = await tx.slot.findUnique({ where: { id: b.slotId || "" } });
          if (!s || s.providerId !== v.providerId || s.startsAt <= new Date())
            throw fail(400, "Choose an available time with the same provider.");
          const c = await tx.slot.updateMany({
            where: { id: s.id, booked: false },
            data: { booked: true },
          });
          if (!c.count) throw fail(409, "Time is already booked.");
          await tx.appointment.update({
            where: { id: v.id },
            data: { slotId: s.id },
          });
        }
        if (b.action !== "complete")
          await tx.slot.update({
            where: { id: v.slotId },
            data: { booked: false },
          });
        await notice(tx, v.patientId, "Appointment " + b.action + " updated.");
        return tx.appointment.findUnique({
          where: { id: v.id },
          include: visitInclude,
        });
      });
      res.json(result);
    }),
  );
  const participant = async (user, appointmentId) => {
    const v = await db.appointment.findUnique({ where: { id: appointmentId } });
    if (!v || ![v.patientId, v.providerId].includes(user.id))
      throw fail(404, "Consultation not found.");
    return v;
  };
  r.get(
    "/appointments/:id/messages",
    signed,
    wrap(async (req, res) => {
      await participant(req.user, req.params.id);
      res.json(
        await db.message.findMany({
          where: { appointmentId: req.params.id },
          orderBy: { createdAt: "asc" },
          take: 200,
        }),
      );
    }),
  );
  r.post(
    "/appointments/:id/messages",
    signed,
    wrap(async (req, res) => {
      const v = await participant(req.user, req.params.id);
      if (v.status !== "BOOKED") throw fail(409, "Consultation is closed.");
      const b = parse(
        z.object({ text: z.string().trim().min(1).max(2000) }),
        req.body,
      );
      const msg = await db.message.create({
        data: { appointmentId: v.id, senderId: req.user.id, text: b.text },
      });
      req.app
        .get("io")
        ?.to("visit:" + v.id)
        .emit("message", msg);
      res.status(201).json(msg);
    }),
  );
  r.get(
    "/records",
    signed,
    wrap(async (req, res) => {
      const where =
        req.user.role === "PATIENT"
          ? { patientId: req.user.id }
          : {
              id: {
                in: (
                  await db.consent.findMany({
                    where: { recipientId: req.user.id },
                    select: { recordId: true },
                  })
                ).map((x) => x.recordId),
              },
            };
      res.json(
        await db.medicalRecord.findMany({
          where,
          select: recordSelect,
          orderBy: { createdAt: "desc" },
        }),
      );
    }),
  );
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 },
  });
  r.post(
    "/records",
    signed,
    patient,
    upload.single("file"),
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          title: str,
          type: z.enum(["REPORT", "PRESCRIPTION", "ALLERGY", "HISTORY"]),
          notes: z.string().max(2000).default(""),
        }),
        req.body,
      );
      let file, mime;
      if (req.file) {
        const buf = req.file.buffer;
        mime =
          buf.subarray(0, 5).toString() === "%PDF-"
            ? "application/pdf"
            : buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
              ? "image/jpeg"
              : buf
                    .subarray(0, 8)
                    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                ? "image/png"
                : null;
        if (!mime) throw fail(400, "Only PDF, PNG or JPEG files are accepted.");
        file = buf;
      }
      res
        .status(201)
        .json(
          await db.medicalRecord.create({
            data: { ...b, patientId: req.user.id, file, mime },
            select: recordSelect,
          }),
        );
    }),
  );
  r.get(
    "/records/:id/file",
    signed,
    wrap(async (req, res) => {
      const row = await db.medicalRecord.findUnique({
        where: { id: req.params.id },
      });
      const consent =
        row &&
        (await db.consent.findUnique({
          where: {
            recipientId_recordId: {
              recipientId: req.user.id,
              recordId: row.id,
            },
          },
        }));
      if (!row?.file || (row.patientId !== req.user.id && !consent))
        throw fail(404, "File not found.");
      res
        .set("Content-Type", row.mime)
        .set("Content-Disposition", 'attachment; filename="medical-record"')
        .set("Cache-Control", "no-store")
        .send(Buffer.from(row.file));
    }),
  );
  r.post(
    "/records/:id/consent",
    signed,
    patient,
    wrap(async (req, res) => {
      const b = parse(z.object({ recipientId: id }), req.body);
      const row = await db.medicalRecord.findFirst({
        where: { id: req.params.id, patientId: req.user.id },
      });
      const recipient = await db.user.findUnique({
        where: { id: b.recipientId },
      });
      if (
        !row ||
        !recipient ||
        (!providers.includes(recipient.role) && recipient.role !== "PHARMACIST")
      )
        throw fail(400, "Record or recipient is invalid.");
      res.json(
        await db.consent.upsert({
          where: {
            recipientId_recordId: {
              recipientId: b.recipientId,
              recordId: row.id,
            },
          },
          create: {
            ownerId: req.user.id,
            recipientId: b.recipientId,
            recordId: row.id,
          },
          update: {},
        }),
      );
    }),
  );
  r.delete(
    "/records/:id/consent/:recipient",
    signed,
    patient,
    wrap(async (req, res) => {
      await db.consent.deleteMany({
        where: {
          ownerId: req.user.id,
          recordId: req.params.id,
          recipientId: req.params.recipient,
        },
      });
      res.json({ ok: true });
    }),
  );
  r.post(
    "/clinical-records",
    signed,
    roles(...providers, "LAB_TECH"),
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          appointmentId: id,
          title: str,
          type: z.enum(["PRESCRIPTION", "REPORT", "HISTORY"]),
          notes: z.string().min(1).max(4000),
        }),
        req.body,
      );
      const v = await db.appointment.findFirst({
        where: { id: b.appointmentId, providerId: req.user.id },
      });
      if (!v) throw fail(404, "Appointment not found.");
      res
        .status(201)
        .json(
          await db.medicalRecord.create({
            data: { ...b, patientId: v.patientId },
            select: recordSelect,
          }),
        );
    }),
  );
  r.get(
    "/wellness",
    signed,
    patient,
    wrap(async (req, res) => {
      const [moods, journals] = await Promise.all([
        db.mood.findMany({
          where: { userId: req.user.id },
          orderBy: { createdAt: "desc" },
          take: 60,
        }),
        db.journal.findMany({
          where: { userId: req.user.id },
          orderBy: { createdAt: "desc" },
          take: 60,
        }),
      ]);
      res.json({ moods, journals });
    }),
  );
  r.post(
    "/wellness",
    signed,
    patient,
    wrap(async (req, res) => {
      const b = parse(
        z
          .object({
            score: z.number().int().min(1).max(5).optional(),
            text: z.string().trim().max(4000).optional(),
          })
          .refine((x) => x.score || x.text, "Enter a mood or journal entry."),
        req.body,
      );
      const result = await db.$transaction(async (tx) => ({
        mood: b.score
          ? await tx.mood.create({
              data: { userId: req.user.id, score: b.score },
            })
          : null,
        journal: b.text
          ? await tx.journal.create({
              data: { userId: req.user.id, text: b.text },
            })
          : null,
      }));
      res.status(201).json(result);
    }),
  );
  r.post(
    "/orders",
    signed,
    patient,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          items: z
            .array(
              z.object({
                productId: id,
                quantity: z.number().int().min(1).max(10),
              }),
            )
            .min(1)
            .max(20),
          rxRecordId: id.optional(),
        }),
        req.body,
      );
      if (new Set(b.items.map((x) => x.productId)).size !== b.items.length)
        throw fail(400, "Duplicate products.");
      const order = await db.$transaction(async (tx) => {
        const products = await tx.product.findMany({
          where: { id: { in: b.items.map((x) => x.productId) } },
        });
        if (products.length !== b.items.length)
          throw fail(400, "Unknown product.");
        if (products.some((p) => p.requiresRx)) {
          const rx = await tx.medicalRecord.findFirst({
            where: {
              id: b.rxRecordId || "",
              patientId: req.user.id,
              type: "PRESCRIPTION",
            },
          });
          if (!rx)
            throw fail(400, "A prescription record is required for review.");
        }
        let total = 0;
        const items = [];
        for (const item of b.items) {
          const p = products.find((x) => x.id === item.productId);
          const claim = await tx.product.updateMany({
            where: { id: p.id, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (!claim.count) throw fail(409, "Insufficient inventory.");
          total += p.price * item.quantity;
          items.push({
            productId: p.id,
            quantity: item.quantity,
            price: p.price,
          });
        }
        const o = await tx.order.create({
          data: {
            userId: req.user.id,
            total,
            rxRecordId: b.rxRecordId,
            items: { create: items },
            invoice: { create: { userId: req.user.id, amount: total } },
          },
          include: { items: true, invoice: true },
        });
        await notice(tx, req.user.id, "Order submitted for review.");
        return o;
      });
      res.status(201).json(order);
    }),
  );
  r.get(
    "/orders",
    signed,
    wrap(async (req, res) => {
      const where = ["ADMIN", "PHARMACIST"].includes(req.user.role)
        ? {}
        : { userId: req.user.id };
      res.json(
        await db.order.findMany({
          where,
          include: { items: { include: { product: true } }, invoice: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      );
    }),
  );
  r.patch(
    "/orders/:id/review",
    signed,
    roles("PHARMACIST", "ADMIN"),
    wrap(async (req, res) => {
      const b = parse(
        z.object({ status: z.enum(["APPROVED", "REJECTED", "READY"]) }),
        req.body,
      );
      const o = await db.$transaction(async (tx) => {
        const row = await tx.order.findUnique({
          where: { id: req.params.id },
          include: { items: true },
        });
        if (
          !row ||
          (row.status !== "PENDING_REVIEW" &&
            !(row.status === "APPROVED" && b.status === "READY"))
        )
          throw fail(409, "Order cannot be updated.");
        if (b.status === "REJECTED")
          for (const item of row.items)
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
        const updated = await tx.order.update({
          where: { id: row.id },
          data: { status: b.status },
        });
        await notice(tx, row.userId, "Order status: " + b.status);
        return updated;
      });
      res.json(o);
    }),
  );
  r.post(
    "/labs/book",
    signed,
    patient,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          testId: id,
          collection: z.enum(["HOME", "CENTRE"]),
          scheduledAt: date,
        }),
        req.body,
      );
      const test = await db.labTest.findUnique({ where: { id: b.testId } });
      if (
        !test ||
        b.scheduledAt <= new Date() ||
        (b.collection === "HOME" && !test.home)
      )
        throw fail(400, "Invalid test booking.");
      const booking = await db.labBooking.create({
        data: {
          patientId: req.user.id,
          testId: test.id,
          collection: b.collection,
          scheduledAt: b.scheduledAt,
          invoice: { create: { userId: req.user.id, amount: test.price } },
        },
        include: { invoice: true },
      });
      await notice(db, req.user.id, "Lab booking confirmed.");
      res.status(201).json(booking);
    }),
  );
  r.get(
    "/labs/bookings",
    signed,
    wrap(async (req, res) => {
      const where = ["ADMIN", "LAB_TECH"].includes(req.user.role)
        ? {}
        : { patientId: req.user.id };
      res.json(
        await db.labBooking.findMany({
          where,
          include: { test: true, invoice: true },
          orderBy: { scheduledAt: "desc" },
        }),
      );
    }),
  );
  r.patch(
    "/labs/bookings/:id",
    signed,
    roles("LAB_TECH", "ADMIN"),
    wrap(async (req, res) => {
      const b = parse(
        z.object({ status: z.enum(["COLLECTED", "COMPLETE", "CANCELLED"]) }),
        req.body,
      );
      res.json(
        await db.labBooking.update({ where: { id: req.params.id }, data: b }),
      );
    }),
  );
  r.get(
    "/notifications",
    signed,
    wrap(async (req, res) =>
      res.json(
        await db.notification.findMany({
          where: { userId: req.user.id },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ),
    ),
  );
  r.post(
    "/notifications/read",
    signed,
    wrap(async (req, res) =>
      res.json(
        await db.notification.updateMany({
          where: { userId: req.user.id },
          data: { read: true },
        }),
      ),
    ),
  );
  r.post(
    "/support",
    signed,
    wrap(async (req, res) => {
      const b = parse(
        z.object({ subject: str, message: z.string().trim().min(1).max(3000) }),
        req.body,
      );
      res
        .status(201)
        .json(await db.ticket.create({ data: { ...b, userId: req.user.id } }));
    }),
  );
  r.get(
    "/support",
    signed,
    wrap(async (req, res) =>
      res.json(
        await db.ticket.findMany({
          where: req.user.role === "ADMIN" ? {} : { userId: req.user.id },
          orderBy: { createdAt: "desc" },
        }),
      ),
    ),
  );
  r.patch(
    "/support/:id",
    signed,
    admin,
    wrap(async (req, res) => {
      const b = parse(
        z.object({ status: z.enum(["OPEN", "CLOSED"]) }),
        req.body,
      );
      res.json(
        await db.ticket.update({ where: { id: req.params.id }, data: b }),
      );
    }),
  );
  r.get(
    "/hospitals/:id/beds",
    signed,
    roles("RECEPTIONIST", "ADMIN"),
    wrap(async (req, res) => {
      if (req.user.role !== "ADMIN" && req.user.hospitalId !== req.params.id)
        throw fail(403, "Permission denied.");
      res.json(await db.bed.findMany({ where: { hospitalId: req.params.id } }));
    }),
  );
  r.post(
    "/admissions",
    signed,
    roles("RECEPTIONIST", "ADMIN"),
    wrap(async (req, res) => {
      const b = parse(z.object({ bedId: id, patientId: id }), req.body);
      const result = await db.$transaction(async (tx) => {
        const bed = await tx.bed.findUnique({ where: { id: b.bedId } });
        const patient = await tx.user.findFirst({
          where: { id: b.patientId, role: "PATIENT" },
        });
        if (
          !bed ||
          !patient ||
          (req.user.role !== "ADMIN" && bed.hospitalId !== req.user.hospitalId)
        )
          throw fail(404, "Bed or patient not found.");
        const claim = await tx.bed.updateMany({
          where: { id: bed.id, occupied: false },
          data: { occupied: true },
        });
        if (!claim.count) throw fail(409, "Bed is occupied.");
        return tx.admission.create({ data: b });
      });
      res.status(201).json(result);
    }),
  );
  r.patch(
    "/admissions/:id/discharge",
    signed,
    roles("RECEPTIONIST", "ADMIN"),
    wrap(async (req, res) => {
      const result = await db.$transaction(async (tx) => {
        const a = await tx.admission.findUnique({
          where: { id: req.params.id },
          include: { bed: true },
        });
        if (
          !a ||
          a.endedAt ||
          (req.user.role !== "ADMIN" &&
            a.bed.hospitalId !== req.user.hospitalId)
        )
          throw fail(404, "Admission not found.");
        await tx.bed.update({
          where: { id: a.bedId },
          data: { occupied: false },
        });
        return tx.admission.update({
          where: { id: a.id },
          data: { endedAt: new Date() },
        });
      });
      res.json(result);
    }),
  );
  r.get(
    "/admin/overview",
    signed,
    admin,
    wrap(async (req, res) => {
      const [users, appointments, orders, inventory, tickets, articles] =
        await Promise.all([
          db.user.findMany({ select: publicUser, take: 200 }),
          db.appointment.count(),
          db.order.count(),
          db.product.findMany(),
          db.ticket.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
          db.article.findMany(),
        ]);
      res.json({ users, appointments, orders, inventory, tickets, articles });
    }),
  );
  r.patch(
    "/admin/users/:id",
    signed,
    admin,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          role: z.enum([
            "PATIENT",
            "DOCTOR",
            "THERAPIST",
            "DENTIST",
            "PHARMACIST",
            "LAB_TECH",
            "RECEPTIONIST",
            "ADMIN",
          ]),
        }),
        req.body,
      );
      if (req.params.id === req.user.id)
        throw fail(400, "Cannot change your own role.");
      res.json(
        await db.user.update({
          where: { id: req.params.id },
          data: b,
          select: publicUser,
        }),
      );
    }),
  );
  r.patch(
    "/admin/products/:id",
    signed,
    admin,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          stock: z.number().int().min(0).max(100000),
          price: z.number().int().min(0).max(100000000),
        }),
        req.body,
      );
      res.json(
        await db.product.update({ where: { id: req.params.id }, data: b }),
      );
    }),
  );
  r.post(
    "/admin/articles",
    signed,
    admin,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          title: str,
          category: str,
          summary: str,
          body: z.string().min(1).max(10000),
          sourceUrl: z.string().url().startsWith("https://"),
          published: z.boolean().default(false),
        }),
        req.body,
      );
      res.status(201).json(await db.article.create({ data: b }));
    }),
  );
  r.patch(
    "/admin/articles/:id",
    signed,
    admin,
    wrap(async (req, res) => {
      const b = parse(z.object({ published: z.boolean() }), req.body);
      res.json(
        await db.article.update({ where: { id: req.params.id }, data: b }),
      );
    }),
  );
  r.post(
    "/payments/:invoiceId",
    signed,
    wrap(async (req, res) => {
      const invoice = await db.invoice.findFirst({
        where: { id: req.params.invoiceId, userId: req.user.id },
      });
      if (!invoice || invoice.status !== "UNPAID")
        throw fail(404, "Unpaid invoice not found.");
      if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        if (!process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_"))
          throw fail(503, "Only Razorpay test keys are accepted.");
        const response = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            Authorization:
              "Basic " +
              Buffer.from(
                process.env.RAZORPAY_KEY_ID +
                  ":" +
                  process.env.RAZORPAY_KEY_SECRET,
              ).toString("base64"),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: invoice.amount,
            currency: "INR",
            receipt: invoice.id,
          }),
        });
        if (!response.ok) throw fail(502, "Razorpay test service unavailable.");
        return res.json({
          mode: "razorpay-test",
          key: process.env.RAZORPAY_KEY_ID,
          order: await response.json(),
        });
      }
      if (process.env.NODE_ENV === "production")
        throw fail(503, "Payment service is not configured.");
      await db.invoice.update({
        where: { id: invoice.id },
        data: { status: "PAID_DEMO" },
      });
      res.json({ mode: "local-simulation", status: "PAID_DEMO" });
    }),
  );
  r.post(
    "/payments/:invoiceId/verify",
    signed,
    wrap(async (req, res) => {
      const b = parse(
        z.object({
          orderId: id,
          paymentId: id,
          signature: z.string().length(64),
        }),
        req.body,
      );
      if (
        !process.env.RAZORPAY_KEY_SECRET ||
        !process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")
      )
        throw fail(503, "Test payments unavailable.");
      const expected = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(b.orderId + "|" + b.paymentId)
        .digest("hex");
      if (
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(b.signature))
      )
        throw fail(400, "Invalid signature.");
      // Confirm the gateway order belongs to this invoice before marking it paid.
      const response = await fetch(
        "https://api.razorpay.com/v1/orders/" + encodeURIComponent(b.orderId),
        {
          headers: {
            Authorization:
              "Basic " +
              Buffer.from(
                process.env.RAZORPAY_KEY_ID +
                  ":" +
                  process.env.RAZORPAY_KEY_SECRET,
              ).toString("base64"),
          },
        },
      );
      if (!response.ok) throw fail(502, "Unable to verify test order.");
      const order = await response.json();
      const invoice = await db.invoice.findFirst({
        where: { id: req.params.invoiceId, userId: req.user.id },
      });
      if (
        !invoice ||
        order.receipt !== invoice.id ||
        order.amount !== invoice.amount ||
        order.status !== "paid"
      )
        throw fail(400, "Order does not match invoice.");
      res.json(
        await db.invoice.update({
          where: { id: invoice.id },
          data: { status: "PAID_TEST" },
        }),
      );
    }),
  );
  return r;
}
