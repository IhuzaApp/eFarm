import { create } from "zustand";
import { persist } from "zustand/middleware";

import { setFavoriteSaved } from "@/app/actions/favorites";

interface FavoritesState {
  ids: string[];
  /** True once the ids come from the account. Guests keep theirs in this browser only. */
  signedIn: boolean;
  toggle: (id: string) => void;
  useAccount: (ids: string[]) => void;
  useGuest: () => void;
}

// skipHydration avoids server/client markup mismatches; StoreHydrator rehydrates after mount.
// A signed-in person's saved pets are never written to this browser, so they cannot leak to the next account.
export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      signedIn: false,
      toggle: (id) => {
        const saved = !get().ids.includes(id);
        set({ ids: saved ? [...get().ids, id] : get().ids.filter((i) => i !== id) });
        if (get().signedIn) {
          setFavoriteSaved(id, saved).then((ok) => {
            if (!ok) set({ ids: saved ? get().ids.filter((i) => i !== id) : [...get().ids, id] });
          });
        }
      },
      useAccount: (ids) => set({ ids, signedIn: true }),
      useGuest: () => set((s) => (s.signedIn ? { ids: [], signedIn: false } : s)),
    }),
    { name: "efarm-favorites", skipHydration: true, partialize: (s) => ({ ids: s.signedIn ? [] : s.ids }) },
  ),
);
