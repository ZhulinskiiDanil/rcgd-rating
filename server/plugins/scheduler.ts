import { synchronize, refreshCoreboard } from "../services/sync";
import { db, one } from "../database";
import { reconcileLevels } from "../services/changes";
import { initializeHeadAdmin } from "../services/initialize";
export default defineNitroPlugin((nitroApp) => {
  db();
  initializeHeadAdmin();
  reconcileLevels();
  if (process.env.SYNC_ENABLED === "false") return;
  let active = false;
  const minutes = Math.max(15, Number(process.env.SYNC_INTERVAL_MINUTES) || 60);
  let coreAttempt = 0;
  async function tick() {
    if (active) return;
    const last = one<{ startedAt: string }>(
      "SELECT startedAt FROM syncRuns ORDER BY id DESC LIMIT 1",
    );
    const fullDue =
      !last || Date.now() - Date.parse(last.startedAt) >= minutes * 60000;
    const core = one<{ value: string }>(
      "SELECT value FROM settings WHERE key='coreUpdatedAt'",
    );
    const coreDue =
      core &&
      Date.now() - Date.parse(core.value) > 2 * minutes * 60000 &&
      Date.now() - coreAttempt >= 15 * 60000;
    if (!fullDue && !coreDue) return;
    active = true;
    try {
      if (fullDue) await synchronize();
      else {
        coreAttempt = Date.now();
        const unmatched = await refreshCoreboard();
        if (unmatched.length)
          console.warn("Не сопоставлены уровни Coreboard", unmatched);
      }
    } catch (error) {
      console.error(
        "Синхронизация:",
        error instanceof Error ? error.message : error,
      );
    } finally {
      active = false;
    }
  }
  const initial = setTimeout(() => void tick(), 3000);
  const timer = setInterval(() => void tick(), 60000);
  timer.unref();
  initial.unref();
  nitroApp.hooks.hook("close", () => {
    clearInterval(timer);
    clearTimeout(initial);
  });
});
