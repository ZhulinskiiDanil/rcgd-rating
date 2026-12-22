import type { Level } from "#shared/types/domain";

// The two views share the same order, including the boundary between the two lists.
export function collection(levels: Level[] | undefined) {
  return (
    levels
      ?.filter(
        (l) =>
          l.localRank &&
          !l.deletedAt &&
          !l.listExcluded &&
          !l.equivalentToId &&
          (l.status === "main" || l.status === "extended"),
      )
      .sort((a, b) => a.localRank! - b.localRank!) ?? []
  );
}

export function wheelDistance(
  e: Pick<
    WheelEvent,
    "ctrlKey" | "metaKey" | "shiftKey" | "deltaX" | "deltaY" | "deltaMode"
  >,
  embedded: boolean,
) {
  if (e.ctrlKey || e.metaKey) return 0;
  const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  // On the homepage reserve vertical scrolling for the rest of the document.
  if (embedded && !horizontal && !e.shiftKey) return 0;
  return (
    (horizontal ? e.deltaX : e.deltaY) *
    (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? 120 : 1)
  );
}
