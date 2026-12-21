import { one } from "../database";
export default defineEventHandler((event) => {
  setResponseHeader(event, "Cache-Control", "no-store");
  return {
    newsHidden: !!one(
      "SELECT 1 FROM settings WHERE key='newsHidden' AND value='1'",
    ),
  };
});
