// Talks to this site's own Postgres database on Neon, over its web address.
import { neon } from "@neondatabase/serverless";
import { URGENT_DAYS, activeIds, newestFirst } from "./active.js";
import { cleanCategory, cleanVideo, dateOf, linkTo } from "./videos.js";
import { readText } from "./importer.js";

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Vercel's database add-on sets DATABASE_URL, and lets you add a prefix to the name.
function address() {
  const names = Object.keys(process.env).sort((a, b) => a.length - b.length);
  for (const wanted of [/(^|_)DATABASE_URL$/, /(^|_)POSTGRES_URL$/]) {
    const name = names.find((n) => wanted.test(n) && /^postgres(ql)?:\/\//.test(process.env[n]));
    if (name) return process.env[name];
  }
  return null;
}

export const connected = () => address() !== null;

// A deleted video keeps its row, with removed_at filled in, so later lists don't bring it back.
const TABLES = [
  ["SELECT pg_advisory_xact_lock(7205759)"], // two visitors at once mustn't both create them
  [`CREATE TABLE IF NOT EXISTS yt_videos (
    id text PRIMARY KEY,
    video_id text NOT NULL UNIQUE,
    title text NOT NULL,
    channel text NOT NULL DEFAULT '',
    categories jsonb NOT NULL DEFAULT '[]',
    intensity text NOT NULL CHECK (intensity IN ('chill', 'deep')),
    note text NOT NULL DEFAULT '',
    urgent_until timestamptz,
    added_at timestamptz NOT NULL,
    n integer NOT NULL DEFAULT 0,
    watched_at timestamptz,
    removed_at timestamptz
  )`],
  ["CREATE TABLE IF NOT EXISTS yt_tries (who text PRIMARY KEY, count integer NOT NULL, until timestamptz NOT NULL)"],
];

// Runs [text, values] pairs together: all of them take effect, or none. Returns the rows of each.
export async function run(queries, again = true) {
  const url = address();
  if (!url) throw new Problem(503, "The database isn't connected yet, so changes can't be saved.");
  try {
    const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(12000) } });
    return await sql.transaction(queries.map(([text, values = []]) => sql.query(text, values)));
  } catch (e) {
    if (e.code === "42P01" && again) {
      // The tables don't exist yet: this is the first time the site has run.
      await run(TABLES, false);
      return run(queries, false);
    }
    if (e.code === "23505") throw new Problem(409, "That video is already on your shelf.");
    console.error("database error", e.code ?? "", e.message);
    if (e.code) throw new Problem(502, "The database couldn't save that.");
    if (/HTTP status/.test(e.message)) throw new Problem(502, "The database refused the request. Check its status in Vercel under Storage.");
    throw new Problem(502, "The database didn't answer. Try again in a moment.");
  }
}

const iso = (d) => (d ? new Date(d).toISOString() : null);
const toVideo = (row) => {
  const v = { id: row.id, videoId: row.video_id, title: row.title, channel: row.channel, categories: row.categories, intensity: row.intensity, addedAt: iso(row.added_at), n: row.n };
  if (row.note) v.note = row.note;
  if (row.urgent_until && new Date(row.urgent_until) > new Date()) v.urgentUntil = iso(row.urgent_until);
  if (row.watched_at) v.watchedAt = iso(row.watched_at);
  return v;
};

export async function shelf() {
  if (!connected()) return { items: [], active: [], saving: false };
  const [rows] = await run([["SELECT * FROM yt_videos WHERE removed_at IS NULL"]]);
  const items = rows.map(toVideo).sort(newestFirst);
  return { items, active: activeIds(items), saving: true };
}

// Which videos are on the shelf now, after a change.
export async function active() {
  const [rows] = await run([["SELECT id, categories, added_at, n, watched_at, urgent_until FROM yt_videos WHERE removed_at IS NULL"]]);
  return activeIds(rows.map(toVideo));
}

// ---------- adding ----------
const MOST = 3000;
export const AT_ONCE = 500;

// Sorts raw entries into what can be added, what is there already, and what can't be read.
async function sift(list, { includeRemoved = false, sort = false } = {}) {
  const [rows] = await run([["SELECT id, video_id, title, removed_at IS NOT NULL AS removed FROM yt_videos"]]);
  const known = new Map(rows.map((r) => [r.video_id, r]));
  const ids = new Set(rows.map((r) => r.id));
  const result = { ready: [], untitled: [], repeats: [], removedBefore: [], unreadable: [] };
  const now = Date.now();

  list.forEach((raw, i) => {
    // If a category was empty in a backup, it stays empty.
    const { video, untitled, problem, what } = cleanVideo(raw, { sort: sort && !(raw?.videoId && raw.addedAt) });
    if (problem) return result.unreadable.push({ what: what ?? "An entry", why: problem });
    const found = known.get(video.videoId);
    if (found && !found.removed) return result.repeats.push(found.title || video.title || video.videoId);
    if (found && !includeRemoved) return result.removedBefore.push(found.title);
    if (found) ids.delete(found.id); // its old row goes when this one is saved
    if (ids.has(video.id)) video.id = `v${video.videoId}`;
    if (ids.has(video.id)) video.id += `-${now.toString(36)}`;
    // A downloaded backup carries its own dates.
    const added = dateOf(raw.addedAt), watched = dateOf(raw.watchedAt), urgent = dateOf(raw.urgentUntil);
    video.addedAt = added && Date.parse(added) <= now ? added : new Date(now).toISOString();
    if (watched) video.watchedAt = Date.parse(watched) <= now ? watched : new Date(now).toISOString();
    if (urgent && Date.parse(urgent) > now && Date.parse(urgent) <= now + URGENT_DAYS * 864e5) video.urgentUntil = urgent;
    video.n = Number.isInteger(raw.n) && raw.n >= 0 && raw.n < 1e6 ? raw.n : i;
    ids.add(video.id);
    known.set(video.videoId, { id: video.id, title: video.title });
    result[untitled ? "untitled" : "ready"].push(video);
  });
  return result;
}

// Works out what a pasted list would change, without changing anything.
export async function check(text) {
  if (typeof text !== "string" || !text.trim()) throw new Problem(400, "Paste a list or choose a file first.");
  const { entries, unreadable } = readText(text);
  const backup = entries.every((e) => e?.videoId && e.addedAt); // nothing to look up, so it can be longer
  if (entries.length > (backup ? MOST * 4 : MOST)) throw new Problem(400, "That's more than 3,000 videos. Split the list and add it in parts.");
  if (!entries.length) throw new Problem(400, "There are no YouTube videos in that. Paste links, a list or a file from YouTube.");
  const result = await sift(entries, { sort: true });
  result.unreadable.unshift(...unreadable);
  return result;
}

export async function save(list, { includeRemoved = false } = {}) {
  if (!Array.isArray(list)) throw new Problem(400, "Expected a list of videos.");
  if (list.length > AT_ONCE) throw new Problem(400, `Send at most ${AT_ONCE} videos at a time.`);
  const { ready, untitled, unreadable, ...rest } = await sift(list, { includeRemoved });
  for (const v of untitled) unreadable.push({ what: v.videoId, why: "No title" });
  let added = [];
  if (ready.length) {
    const rows = ready.map((v) => ({ id: v.id, video_id: v.videoId, title: v.title, channel: v.channel, categories: v.categories, intensity: v.intensity, note: v.note ?? "", urgent_until: v.urgentUntil ?? null, added_at: v.addedAt, n: v.n, watched_at: v.watchedAt ?? null }));
    const queries = [[`INSERT INTO yt_videos (id, video_id, title, channel, categories, intensity, note, urgent_until, added_at, n, watched_at)
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(id text, video_id text, title text, channel text, categories jsonb, intensity text, note text, urgent_until timestamptz, added_at timestamptz, n integer, watched_at timestamptz)
      ON CONFLICT DO NOTHING RETURNING id`, [JSON.stringify(rows)]]];
    if (includeRemoved) queries.unshift(["DELETE FROM yt_videos WHERE removed_at IS NOT NULL AND video_id = ANY($1::text[])", [ready.map((v) => v.videoId)]]);
    const saved = new Set((await run(queries)).at(-1).map((r) => r.id));
    added = ready.filter((v) => saved.has(v.id));
  }
  return { ...rest, unreadable, added };
}

export async function addOne(raw) {
  const r = await save([{ ...raw, id: undefined, addedAt: undefined, watchedAt: undefined, n: 0, urgentUntil: raw?.urgent === true ? urgentDate() : undefined }], { includeRemoved: true });
  if (r.unreadable.length) throw new Problem(400, r.unreadable[0].why === "No title" ? "Add a title first." : "That doesn't look like a link to a YouTube video.");
  if (!r.added.length) throw new Problem(409, "That video is already on your shelf.");
  return r.added[0];
}

// ---------- changing one ----------
const GONE = "That video isn't on the shelf any more. Reload the page.";
async function change(id, set, values = []) {
  const [rows] = await run([[`UPDATE yt_videos SET ${set} WHERE id = $1 AND removed_at IS NULL RETURNING *`, [String(id), ...values]]]);
  if (!rows.length) throw new Problem(404, GONE);
  return toVideo(rows[0]);
}

// Changes the details of a book and leaves its dates and marks alone.
export async function edit(id, raw) {
  const { video, untitled, problem } = cleanVideo(raw);
  if (problem) throw new Problem(400, "That doesn't look like a link to a YouTube video.");
  if (untitled) throw new Problem(400, "Add a title first.");
  const [same, , rows] = await run([
    ["SELECT id FROM yt_videos WHERE video_id = $1 AND id <> $2 AND removed_at IS NULL", [video.videoId, String(id)]],
    ["DELETE FROM yt_videos WHERE video_id = $1 AND id <> $2 AND removed_at IS NOT NULL AND EXISTS (SELECT 1 FROM yt_videos WHERE id = $2 AND removed_at IS NULL)", [video.videoId, String(id)]],
    [`UPDATE yt_videos SET video_id = $2, title = $3, channel = $4, categories = $5::jsonb, intensity = $6, note = $7
      WHERE id = $1 AND removed_at IS NULL AND NOT EXISTS (SELECT 1 FROM yt_videos o WHERE o.video_id = $2 AND o.id <> $1) RETURNING *`,
      [String(id), video.videoId, video.title, video.channel, JSON.stringify(video.categories), video.intensity, video.note ?? ""]],
  ]);
  if (same.length) throw new Problem(409, "Another book on your shelf is already that video.");
  if (!rows.length) throw new Problem(404, GONE);
  return toVideo(rows[0]);
}

export const setWatched = (id, on) => change(id, on ? "watched_at = coalesce(watched_at, now())" : "watched_at = NULL");

const urgentDate = () => new Date(Date.now() + URGENT_DAYS * 864e5).toISOString();
export const setUrgent = (id, on) => change(id, "urgent_until = $2::timestamptz", [on ? urgentDate() : null]);

export function setIntensity(id, intensity) {
  if (!["chill", "deep"].includes(intensity)) throw new Problem(400, "Choose Chill or Deep.");
  return change(id, "intensity = $2", [intensity]);
}

// Gives several unsorted videos a category at once. Any that were sorted meanwhile are left alone.
export async function sortMany(ids, name) {
  const category = cleanCategory(name);
  if (!category) throw new Problem(400, "Choose a category.");
  if (!Array.isArray(ids) || !ids.length || ids.length > AT_ONCE || ids.some((id) => typeof id !== "string")) throw new Problem(400, "Choose some videos first.");
  const [rows] = await run([["UPDATE yt_videos SET categories = $2::jsonb WHERE id = ANY($1::text[]) AND categories = '[]'::jsonb AND removed_at IS NULL RETURNING id", [ids, JSON.stringify([category])]]]);
  return { category, sorted: rows.map((r) => r.id) };
}

export const remove = (id) => change(id, "removed_at = now()");

export async function restore(id) {
  const [rows] = await run([["UPDATE yt_videos SET removed_at = NULL WHERE id = $1 RETURNING *", [String(id)]]]);
  if (!rows.length) throw new Problem(404, "That video can't be brought back. Add its link again.");
  return toVideo(rows[0]);
}

export const asText = (items) => items.map((i) => `${i.watchedAt ? "[watched] " : ""}${i.title} | ${i.channel} | ${linkTo(i.videoId)}`).join("\n");
