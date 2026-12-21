import { all, one } from "../database";
export default defineEventHandler((event) => {
  setResponseHeader(event, "Cache-Control", "no-store");
  if (one("SELECT 1 FROM settings WHERE key='newsHidden' AND value='1'"))
    throw createError({ statusCode: 404, statusMessage: "Not Found" });
  return all<{ id: number; title: string; createdAt: string }>(
    "SELECT id,title,createdAt FROM changes WHERE kind='news' ORDER BY id DESC LIMIT 100",
  );
});
