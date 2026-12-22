export type LevelView = "tiles" | "list";
export function useLevelView(place: "catalog" | "profile") {
  const preferred = useCookie<LevelView>("spb-levels-" + place, {
    default: () => (place === "catalog" ? "tiles" : "list"),
    sameSite: "lax",
    maxAge: 31536000,
  });
  return computed<LevelView>({
    get: () => (preferred.value === "list" ? "list" : "tiles"),
    set: (next) => {
      preferred.value = next;
    },
  });
}
