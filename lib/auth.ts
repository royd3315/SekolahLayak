import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { database } from "./database";

const derive = promisify(scrypt);
const cookie = "sekolahlayak_session";
const duration = 60 * 60 * 24 * 7;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = await derive(password, salt, 64) as Buffer;
  return salt + ":" + hash.toString("hex");
}

export async function passwordMatches(password: string, stored = "0".repeat(32) + ":" + "0".repeat(128)) {
  const [salt] = stored.split(":");
  const computed = await hashPassword(password, salt);
  const expected = Buffer.from(stored);
  const candidate = Buffer.from(computed);
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

export async function userFromRequest(request: NextRequest) {
  const token = request.cookies.get(cookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !process.env.DATABASE_URL) return null;
  const session = await database().session.findUnique({ where: { tokenHash: digest(token) }, include: { user: true } });
  return session && session.expiresAt > new Date() ? { id: session.user.id, email: session.user.email } : null;
}

function secureCookies(request: NextRequest) {
  return request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}

export async function startSession(request: NextRequest, user: { id: string; email: string }) {
  const token = randomBytes(32).toString("hex");
  const previous = request.cookies.get(cookie)?.value;
  if (previous) await database().session.deleteMany({ where: { tokenHash: digest(previous) } });
  await database().session.create({
    data: { tokenHash: digest(token), userId: user.id, expiresAt: new Date(Date.now() + duration * 1000) },
  });
  const response = NextResponse.json({ user });
  response.cookies.set(cookie, token, { httpOnly: true, sameSite: "lax", secure: secureCookies(request), path: "/", maxAge: duration });
  return response;
}

export async function endSession(request: NextRequest) {
  const token = request.cookies.get(cookie)?.value;
  if (token) await database().session.deleteMany({ where: { tokenHash: digest(token) } });
  const response = NextResponse.json({ user: null });
  response.cookies.set(cookie, "", { httpOnly: true, sameSite: "lax", secure: secureCookies(request), path: "/", maxAge: 0 });
  return response;
}
