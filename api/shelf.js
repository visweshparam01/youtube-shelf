import { body, handle, isOwner, requireOwner } from "../lib/auth.js";
import { Problem, active, addOne, asText, check, edit, remove, restore, save, setIntensity, setUrgent, setWatched, shelf, sortMany } from "../lib/store.js";

const actions = {
  add: async ({ video }) => ({ item: await addOne(video) }),
  edit: async ({ id, video }) => ({ item: await edit(id, video) }),
  import: ({ videos }) => save(videos),
  watched: async ({ id, on }) => ({ item: await setWatched(id, Boolean(on)) }),
  urgent: async ({ id, on }) => ({ item: await setUrgent(id, Boolean(on)) }),
  intensity: async ({ id, intensity }) => ({ item: await setIntensity(id, intensity) }),
  sort: ({ ids, category }) => sortMany(ids, category),
  remove: async ({ id }) => (await remove(id), { removed: id }),
  restore: async ({ id }) => ({ item: await restore(id) }),
};

export default handle(async (req, res) => {
  if (req.method === "POST") {
    requireOwner(req);
    const data = body(req);
    if (data.action === "check") return res.status(200).json(await check(data.text));
    if (!Object.hasOwn(actions, data.action)) throw new Problem(400, "Unknown action.");
    const result = await actions[data.action](data);
    // One change can move another video up from the Library, so say what is on the shelf now.
    return res.status(200).json({ ...result, active: await active() });
  }
  if (req.method !== "GET") throw new Problem(405, "Not allowed.");
  const result = await shelf();
  // Plain list, in the same form the import box reads: /api/shelf?format=text
  if (req.query?.format === "text") {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(200).send(asText(result.items));
  }
  res.status(200).json({ ...result, owner: isOwner(req) });
});
