// Reads a pasted list, whatever shape it is in, and returns one raw entry per video.
// Nothing is looked up or saved here.
import { dateOf, videoIdOf } from "./videos.js";

// A bare list, {"videos": [...]}, or a chat reply with the list inside it.
function readJson(text) {
  const from = text.search(/\[\s*[{"]/);
  const tries = [text, text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1], from < 0 ? "" : text.slice(from, text.lastIndexOf("]") + 1)];
  for (const t of tries) {
    if (!t || !/^\s*[[{]/.test(t)) continue;
    try {
      const data = JSON.parse(t);
      const list = Array.isArray(data) ? data : data.videos ?? data.items ?? (data.link || data.url || data.videoId ? [data] : null);
      if (Array.isArray(list)) return list;
    } catch {}
  }
  return null;
}

// Title | Channel | URL. Titles often contain "|" themselves, so this reads from the end.
function readPiped(line) {
  const row = line.replace(/^\s*\|/, "").replace(/\|\s*$/, "");
  const last = row.lastIndexOf("|"), link = row.slice(last + 1).trim();
  if (last < 0 || !videoIdOf(link)) return null;
  const rest = row.slice(0, last), bar = rest.lastIndexOf("|");
  return { title: rest.slice(0, Math.max(0, bar)).trim() || (bar < 0 ? rest.trim() : ""), channel: bar < 0 ? "" : rest.slice(bar + 1).trim(), link };
}

const firstCell = (line) => line.match(/^\s*(?:"([^"]*)"|([^,;\t]*))\s*(?:[,;\t]|$)/);

function readLine(line) {
  if (line.includes("|")) {
    const piped = readPiped(line);
    if (piped) return piped;
  }
  if (videoIdOf(line)) return { link: line };
  // A row of a spreadsheet file. YouTube's own export puts the date it was saved in the second column.
  const cell = firstCell(line);
  const id = (cell?.[1] ?? cell?.[2] ?? "").trim();
  if (cell && cell[0].length < line.length && videoIdOf(id)) {
    const second = firstCell(line.slice(cell[0].length));
    const date = (second?.[1] ?? second?.[2] ?? "").trim();
    return { link: id, addedAt: /^\d{4}-\d\d-\d\d/.test(date) ? dateOf(date.replace(/ UTC$/, "Z").replace(" ", "T")) ?? undefined : undefined };
  }
  // A link with something around it, such as "1. https://youtu.be/…".
  const inside = line.split(/[\s<>()[\]"]+/).find((word) => /youtu/i.test(word) && videoIdOf(word));
  return inside ? { link: inside } : null;
}

// Returns {entries, unreadable}. Entries are checked later, one by one.
export function readText(text) {
  const json = readJson(text);
  if (json) return { entries: json, unreadable: [] };
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // Everything up to a "Video ID" heading describes the playlist, not the videos.
  const heading = lines.findIndex((l) => /^"?video\s*id"?\s*([,;\t]|$)/i.test(l));
  const entries = [], unreadable = [];
  for (const line of lines.slice(heading + 1)) {
    if (/^[\s|:+-]+$/.test(line) || /^```/.test(line) || /^\|?\s*title\s*\|.*(url|link)\s*\|?$/i.test(line)) continue; // table headings and rules
    const entry = readLine(line);
    if (entry) entries.push(entry);
    else unreadable.push({ what: line.slice(0, 80), why: "No link to a YouTube video" });
  }
  return { entries, unreadable };
}
