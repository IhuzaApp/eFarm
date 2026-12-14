import { create } from "zustand";
import { persist } from "zustand/middleware";

interface FavoritesState {
  ids: string[];
  toggle: (id: string) => void;
}

// skipHydration avoids server/client markup mismatches; StoreHydrator rehydrates after mount.
export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set({
          ids: get().ids.includes(id)
            ? get().ids.filter((i) => i !== id)
            : [...get().ids, id],
        }),
    }),
    { name: "petconnect-favorites", skipHydration: true },
  ),
);
