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
