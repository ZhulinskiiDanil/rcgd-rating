import { db } from "../../../../database";
import { undoAction } from "../../../../services/admin-undo";
export default defineEventHandler(async (event) => {
  const user = await requirePermission(event, "head-admin");
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isSafeInteger(id) || id < 1)
    throw createError({ statusCode: 400 });
  return undoAction(db(), id, user.id);
});
