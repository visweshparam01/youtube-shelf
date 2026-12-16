// Gets a video's title and channel from YouTube, and suggests where it belongs.
import { lookup as dns } from "node:dns/promises";
import { isIP } from "node:net";
import { body, handle, requireOwner } from "../lib/auth.js";
import { looksUrgent } from "../lib/categorizer.js";
import { cleanVideo, linkTo, videoIdOf } from "../lib/videos.js";
import { Problem } from "../lib/store.js";

const privateAddress = (ip) =>
  /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(::1?$|f[cd]|fe[89ab]|::ffff:)/i.test(ip);

async function checkHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host) ? [{ address: host }] : await dns(host, { all: true });
  if (!found.length || found.some((a) => privateAddress(a.address))) throw new Error("private address");
}

async function get(link) {
  let url = new URL(link);
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error("bad redirect");
    await checkHost(url.hostname);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; my-youtube-shelf link preview)", Accept: "application/json" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location"), url);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      chunks.push(chunk);
      size += chunk.length;
      if (size > 1_500_000) break;
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("too many redirects");
}

// Asks YouTube for a video's title and channel. It doesn't give the length, date or views.
async function details(videoId) {
  const o = JSON.parse(await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(linkTo(videoId))}`));
  const { video, untitled } = cleanVideo({ videoId, title: o.title, channel: o.author_name }, { sort: true });
  if (untitled) throw new Error("no title");
  const { title, channel, categories, intensity } = video;
  return { videoId, title, channel, categories, intensity };
}

export default handle(async (req, res) => {
  requireOwner(req);
  if (req.method === "POST") {
    // Up to 25 at a time, for lists. One that fails doesn't stop the others.
    const { ids } = body(req);
    if (!Array.isArray(ids) || !ids.length || ids.length > 25) throw new Problem(400, "Send 1 to 25 video IDs.");
    const found = [], failed = [];
    await Promise.all(ids.map(async (id) => {
      const videoId = videoIdOf(id);
      if (!videoId) return failed.push({ videoId: String(id).slice(0, 40), why: "Not a video ID" });
      try {
        found.push(await details(videoId));
      } catch (e) {
        // 401, 403, 404 and 400 are YouTube's answer. Anything else may work a moment later.
        const refused = /^status 40[0134]$/.test(e.message);
        failed.push({ videoId, why: refused ? "Private, deleted or blocked by its owner" : "YouTube didn't answer", again: !refused });
      }
    }));
    return res.status(200).json({ found, failed });
  }
  if (req.method !== "GET") throw new Problem(405, "Not allowed.");
  const videoId = videoIdOf(req.query?.url);
  if (!videoId) throw new Problem(400, "That doesn't look like a link to a YouTube video.");
  try {
    const found = await details(videoId);
    return res.status(200).json({ ...found, link: linkTo(videoId), urgent: looksUrgent(found.title) });
  } catch (e) {
    console.error("lookup failed", e.message);
    throw new Problem(422, "YouTube wouldn't share this video's details. It may be private or deleted. You can fill them in below.");
  }
});
