import { z } from "zod";
import { db } from "../../database";
import { logChange } from "../../services/changes";
import { withAudit } from "../../services/admin-undo";
export default defineEventHandler(async (event) => {
  const user = await requirePermission(event, "head-admin");
  const { hidden } = await readValidatedBody(
    event,
    z.object({ hidden: z.boolean() }).parse,
  );
  return withAudit(db(), user.id, "Видимость новостей", () => {
    db()
      .prepare(
        "INSERT INTO settings(key,value) VALUES('newsHidden',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run(hidden ? "1" : "0");
    logChange(
      "news-visibility",
      null,
      hidden ? "Новости скрыты для всех" : "Новости опубликованы",
      null,
      { value: hidden ? "Скрыты" : "Видны" },
      user.id,
      false,
    );
    return { newsHidden: hidden };
  });
});
