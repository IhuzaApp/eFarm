import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LocationState {
  /** What the navbar shows, for example "Kimironko, Kigali, Rwanda". */
  label: string;
  /** What the marketplace searches for, for example "Kimironko". */
  search: string;
  set: (label: string, search: string) => void;
}

/** The place the visitor browses animals near. It stays in this browser only and is never an exact address. */
export const useLocation = create<LocationState>()(
  persist(
    (set) => ({
      label: "Kigali, Rwanda",
      search: "Kigali",
      set: (label, search) => set({ label, search }),
    }),
    { name: "efarm-location", skipHydration: true },
  ),
);
