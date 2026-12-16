import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { Problem, connected, run } from "./store.js";

const COOKIE = "shelf_owner";
const DAYS = 180;
const passcode = () => process.env.SHELF_PASSCODE || "";

const sign = (expires) => createHmac("sha256", passcode()).update(`shelf-owner:${expires}`).digest("hex");
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export function isOwner(req) {
  if (!passcode()) return false;
  const found = (req.headers.cookie || "").match(/(?:^|;\s*)shelf_owner=(\d+)\.([0-9a-f]{64})/);
  return Boolean(found && Number(found[1]) > Date.now() && same(found[2], sign(found[1])));
}

export function requireOwner(req) {
  if (!isOwner(req)) throw new Problem(401, "Enter your passcode to change the shelf.");
}

const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

export async function signIn(req, res, attempt) {
  if (passcode().length < 8) {
    throw new Problem(503, "Set SHELF_PASSCODE (at least 8 characters) in Vercel, then redeploy.");
  }
  if (!connected()) throw new Problem(503, "Connect the database in Vercel first, then redeploy.");
  const who = String(req.headers["x-forwarded-for"] || "local").split(",")[0].trim();
  const key = createHash("sha256").update(who).digest("hex").slice(0, 16);
  const [, [{ count }]] = await run([
    ["DELETE FROM yt_tries WHERE until < now()"],
    ["INSERT INTO yt_tries (who, count, until) VALUES ($1, 1, now() + interval '15 minutes') ON CONFLICT (who) DO UPDATE SET count = yt_tries.count + 1 RETURNING count", [key]],
  ]);
  if (count > 10) throw new Problem(429, "Too many wrong passcodes. Try again in 15 minutes.");
  if (typeof attempt !== "string" || !same(attempt, passcode())) throw new Problem(401, "That passcode isn't right.");
  await run([["DELETE FROM yt_tries WHERE who = $1", [key]]]);
  const expires = Date.now() + DAYS * 864e5;
  res.setHeader("Set-Cookie", cookie(`${expires}.${sign(expires)}`, DAYS * 86400));
}

export const signOut = (res) => res.setHeader("Set-Cookie", cookie("", 0));

// Shared wrapper: never cached, and every failure comes back as a readable message.
export const handle = (fn) => async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    await fn(req, res);
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e);
    res.status(e.status ?? 500).json({ error: e instanceof Problem ? e.message : "Something broke on the server. Try again." });
  }
};

export function body(req) {
  if (!/^application\/json/i.test(req.headers["content-type"] || "")) throw new Problem(415, "Send JSON.");
  let data;
  try {
    data = req.body;
  } catch {
    throw new Problem(400, "That isn't valid JSON.");
  }
  if (!data || typeof data !== "object") throw new Problem(400, "That isn't valid JSON.");
  return data;
}
