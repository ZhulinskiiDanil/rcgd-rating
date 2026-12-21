import { db } from "../../../database";
import { auditDetails } from "../../../services/admin-audit";
export default defineEventHandler(async (event) => {
  await requirePermission(event, "head-admin");
  setResponseHeader(event, "Cache-Control", "no-store");
  return auditDetails(db(), Number(getRouterParam(event, "id")));
});
