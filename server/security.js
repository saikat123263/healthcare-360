import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const production = process.env.NODE_ENV === "production";
if (
  production &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
) {
  throw new Error(
    "JWT_SECRET must contain at least 32 characters in production",
  );
}
export const secret =
  process.env.JWT_SECRET || crypto.randomBytes(48).toString("hex");
export const hashPassword = (password) => bcrypt.hash(password, 12);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);
export const tokenHash = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
export const issueToken = (user) =>
  jwt.sign({ sub: user.id }, secret, {
    expiresIn: "8h",
    issuer: "healthclinic24x7",
  });
export function readToken(token) {
  try {
    return jwt.verify(token, secret, { issuer: "healthclinic24x7" }).sub;
  } catch {
    return null;
  }
}
export function cookieToken(header = "") {
  return header
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("hc_session="))
    ?.slice(11);
}
export const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true,
  specialty: true,
  bio: true,
  hospitalId: true,
};
export function sessionCookie(res, user) {
  res.cookie("hc_session", issueToken(user), {
    httpOnly: true,
    secure: production,
    sameSite: "strict",
    maxAge: 8 * 3600000,
    path: "/",
  });
}
export function auth(db) {
  return async (req, res, next) => {
    try {
      const id = readToken(
        cookieToken(req.headers.cookie) ||
          req.headers.authorization?.replace(/^Bearer /, "") ||
          "",
      );
      if (!id)
        return res.status(401).json({ error: "Please sign in to continue." });
      req.user = await db.user.findUnique({
        where: { id },
        select: publicUser,
      });
      if (!req.user) return res.status(401).json({ error: "Session expired." });
      next();
    } catch (e) {
      next(e);
    }
  };
}
export const roles =
  (...allowed) =>
  (req, res, next) =>
    allowed.includes(req.user.role)
      ? next()
      : res.status(403).json({ error: "Permission denied." });
export const fail = (status, message) =>
  Object.assign(new Error(message), { status });
