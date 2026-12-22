import type { Level } from "#shared/types/domain";
import type { Victor } from "#shared/utils/victors";
import type { mountRack } from "~/lib/pressing/rack";

type Options = Parameters<typeof mountRack>;
export function useDiscRack(
  levels: Readonly<Ref<Level[]>>,
  state: () => Omit<Options[3], "night">,
  victors: (level: Level) => Victor[],
  events: Pick<Options[4], "select" | "view" | "toggle" | "close" | "follow">,
  embedded = false,
) {
  const dark = inject<Readonly<Ref<boolean>>>("spb-dark", ref(false));
  const prefs = computed(() => ({ ...state(), night: dark.value }));
  const canvas = ref<HTMLCanvasElement>();
  const ready = ref(false);
  const flat = ref(false);
  const preparing = ref(true);
  let rack: ReturnType<typeof mountRack>;
  let mounting = 0;

  function stop() {
    mounting++;
    rack?.destroy();
    rack = undefined;
    ready.value = false;
  }
  function unavailable() {
    stop();
    preparing.value = false;
    flat.value = true;
  }
  // Acquire the GPU only when a live canvas has catalogue data. Do not mount
  // a late import onto a canvas replaced by another page or refreshed list.
  async function start() {
    stop();
    const id = mounting;
    const element = canvas.value;
    if (!element || !levels.value.length) return;
    flat.value = false;
    preparing.value = true;
    try {
      const { mountRack } = await import("~/lib/pressing/rack");
      if (id !== mounting) return;
      rack = mountRack(
        element,
        levels.value,
        victors,
        prefs.value,
        {
          ...events,
          busy(value) {
            preparing.value = value;
          },
          ready() {
            ready.value = true;
          },
          lost: unavailable,
        },
        embedded,
      );
      if (!rack) unavailable();
    } catch (e) {
      if (id !== mounting) return;
      if (import.meta.dev) console.warn(e);
      unavailable();
    }
  }
  watch([canvas, levels], start, { flush: "post" });
  watch(prefs, (next) => rack?.update(next), { flush: "post" });
  onBeforeUnmount(stop);

  return { canvas, ready, flat, preparing, reset: () => rack?.reset() };
}
