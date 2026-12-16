// What a video is, and the checks every one passes before it is saved.
import { CATEGORIES, guessIntensity, sortVideo } from "./categorizer.js";

const ID = /^[\w-]{11}$/;
const NOT_IDS = ["videoseries", "live_stream"]; // embed addresses that aren't a single video
const RESERVED = ["all", "urgent", "not sorted"]; // the shelf's own filters

export const linkTo = (videoId) => `https://www.youtube.com/watch?v=${videoId}`;

// Takes a YouTube link of any kind, or a bare video ID, and returns the ID or null.
// Playlist, time and tracking codes are dropped because only the ID is kept.
export function videoIdOf(value) {
  const text = String(value ?? "").trim();
  if (ID.test(text)) return NOT_IDS.includes(text) ? null : text;
  if (!text || text.length > 2000) return null;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const path = url.pathname.split("/");
  let id = null;
  if (host === "youtu.be") id = path[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (path[1] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "live", "embed"].includes(path[1])) id = path[2];
  }
  return ID.test(id ?? "") && !NOT_IDS.includes(id) ? id : null;
}

const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim().slice(0, max) : "");

export function dateOf(value) {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return isNaN(date) || date.getUTCFullYear() < 2005 || date.getUTCFullYear() > 2100 ? null : date.toISOString();
}

export function cleanCategory(value) {
  const name = text(typeof value === "string" ? value.replace(/;/g, " ") : value, 40);
  if (RESERVED.includes(name.toLowerCase())) return "";
  return CATEGORIES.find((c) => c.toLowerCase() === name.toLowerCase()) ?? name;
}

// Categories are separated only by ";", because some names contain commas.
const categoriesOf = (value) => {
  const list = Array.isArray(value) ? value : String(value ?? "").split(";");
  return [...new Set(list.map(cleanCategory).filter(Boolean))].slice(0, 3);
};

// Accepts one entry from a list or the add form. Returns {video}, {video, untitled} when only
// the title is missing, or {problem}. With sort, a video without a category is given one.
export function cleanVideo(raw, { sort = false } = {}) {
  if (typeof raw === "string") raw = { link: raw };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { problem: "Not a video" };
  const given = raw.videoId ?? raw.link ?? raw.url ?? (videoIdOf(raw.id) ? raw.id : undefined);
  const videoId = videoIdOf(given);
  if (!videoId) return { problem: given ? "Not a link to a YouTube video" : "No YouTube link", what: text(raw.title, 80) || text(given, 80) || "An entry" };
  const video = {
    id: typeof raw.id === "string" && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : `v${videoId}`,
    videoId,
    title: text(raw.title, 300),
    channel: text(raw.channel ?? raw.author, 160),
    categories: categoriesOf(raw.categories ?? raw.category ?? raw.topics),
    intensity: ["chill", "deep"].includes(String(raw.intensity).toLowerCase()) ? raw.intensity.toLowerCase() : "",
  };
  const note = text(raw.note ?? raw.description, 400);
  if (note) video.note = note;
  if (!video.title) return { video, untitled: true };
  if (sort && !video.categories.length) video.categories = sortVideo(video);
  video.intensity ||= guessIntensity(video);
  return { video };
}
