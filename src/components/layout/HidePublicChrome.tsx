"use client";

import { useEffect, useRef } from "react";

/**
 * Hides parts of the public chrome while a layout is on screen. It renders a style tag, so it goes away
 * with the layout and nothing needs to know the current address.
 * - "all": the admin console, which has its own navigation.
 * - "auth": sign-in and sign-up pages, which fill a phone screen with no header, footer or tab bar.
 * - "app": signed-in areas, which have their own tab bar on phones and no footer there.
 *
 * Next keeps pages you have left in the document, hidden, so their style tags would go on hiding the navigation on every other page.
 * The style tag is therefore switched off when its page is no longer the one on screen, and back on when it returns.
 */
export default function HidePublicChrome({ mode }: { mode: "all" | "app" | "auth" }) {
  const style = useRef<HTMLStyleElement>(null);

  useEffect(() => {
    const el = style.current;
    if (!el) return;
    el.media = "all";
    return () => {
      el.media = "not all";
    };
  }, []);

  const css =
    mode === "auth"
      ? "@media (max-width:639px){[data-public-chrome]{display:none!important}}"
      : mode === "all"
      ? '[data-public-chrome]{display:none!important}'
      : '[data-public-chrome="tabbar"]{display:none!important}@media (max-width:1023px){[data-public-chrome="footer"]{display:none!important}}';
  return <style ref={style}>{css}</style>;
}
