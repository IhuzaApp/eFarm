"use client";

import { useEffect } from "react";
import { useFavorites } from "@/store/favorites";

export default function StoreHydrator() {
  useEffect(() => {
    useFavorites.persist.rehydrate();
  }, []);
  return null;
}
