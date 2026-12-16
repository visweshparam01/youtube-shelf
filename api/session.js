import { body, handle, isOwner, signIn, signOut } from "../lib/auth.js";

export default handle(async (req, res) => {
  if (req.method === "POST") {
    await signIn(req, res, body(req).passcode);
    return res.status(200).json({ owner: true });
  }
  if (req.method === "DELETE") {
    signOut(res);
    return res.status(200).json({ owner: false });
  }
  res.status(200).json({ owner: isOwner(req) });
});
