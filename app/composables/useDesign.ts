export type Design = "neva" | "sails";

export const designs = [
  { id: "neva", title: "Нева", icon: "bridge" },
  { id: "sails", title: "Алые паруса", icon: "ship" },
] as const;

export const isDesign = (value: unknown): value is Design =>
  value === "neva" || value === "sails";

export function useDesign() {
  const route = useRoute();
  const preference = useCookie<Design>("spb-design", {
    sameSite: "lax",
    maxAge: 31536000,
  });
  const design = useState<Design>("design", () =>
    isDesign(route.query.design)
      ? route.query.design
      : preference.value === "sails"
        ? "sails"
        : "neva",
  );
  return {
    design,
    preference,
    playful: computed(() => design.value === "sails"),
  };
}

// The new content stays interactive even when native transitions are unavailable.
export function changeView(update: () => void) {
  if (
    import.meta.client &&
    document.startViewTransition &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const transition = document.startViewTransition(async () => {
      update();
      await nextTick();
    });
    // A second selection can supersede an animation while it is being captured.
    transition.ready.catch((error: Error) => {
      if (error.name !== "AbortError" && error.name !== "InvalidStateError")
        console.error(error);
    });
  } else update();
}
