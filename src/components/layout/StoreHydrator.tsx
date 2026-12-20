"use client";

import { useEffect } from "react";
import { syncFavorites } from "@/app/actions/favorites";
import { useFavorites } from "@/store/favorites";
import { useLocation } from "@/store/location";

/** Loads saved pets: from the account when signed in (merging any saved as a guest), from this browser otherwise. */
export default function StoreHydrator({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    useFavorites.persist.rehydrate();
    useLocation.persist.rehydrate();
    if (!signedIn) {
      useFavorites.getState().useGuest();
      return;
    }
    const guestIds = useFavorites.getState().signedIn ? [] : useFavorites.getState().ids;
    let active = true;
    syncFavorites(guestIds).then((ids) => {
      if (active && ids) useFavorites.getState().useAccount(ids);
    });
    return () => {
      active = false;
    };
  }, [signedIn]);
  return null;
}
