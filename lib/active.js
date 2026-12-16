// Decides which videos are on the shelf. Everything else is in the Library.
// It is worked out from the videos each time and never saved, so it can't go stale.
export const PLACES = 10; // in each category, for videos still to watch
export const WATCHED_DAYS = 7; // a watched video stays this long
export const URGENT_DAYS = 7;
const DAY = 864e5;

export const isUrgent = (video, now = Date.now()) => Boolean(video.urgentUntil) && Date.parse(video.urgentUntil) > now;

// Newest added first. Videos added together keep the order of their list.
export const newestFirst = (a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt) || a.n - b.n || (a.id < b.id ? -1 : 1);

// Returns the ids of the videos on the shelf.
export function activeIds(videos, now = Date.now()) {
  const active = [];
  const taken = new Map(); // first category -> places used
  for (const v of [...videos].sort(newestFirst)) {
    if (isUrgent(v, now)) active.push(v.id);
    else if (v.watchedAt) {
      if (now - Date.parse(v.watchedAt) < WATCHED_DAYS * DAY) active.push(v.id);
    } else {
      const category = v.categories[0] ?? ""; // "" is "Not sorted", which has places too
      const used = taken.get(category) ?? 0;
      if (used >= PLACES) continue;
      taken.set(category, used + 1);
      active.push(v.id);
    }
  }
  return active;
}
