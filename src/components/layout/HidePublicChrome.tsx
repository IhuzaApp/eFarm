/**
 * Hides parts of the public chrome while a layout is on screen. It renders a style tag, so it goes away
 * with the layout and nothing needs to know the current address.
 * - "all": the admin console, which has its own navigation.
 * - "auth": sign-in and sign-up pages, which fill a phone screen with no header, footer or tab bar.
 * - "app": signed-in areas, which have their own tab bar on phones and no footer there.
 */
export default function HidePublicChrome({ mode }: { mode: "all" | "app" | "auth" }) {
  const css =
    mode === "auth"
      ? "@media (max-width:639px){[data-public-chrome]{display:none!important}}"
      : mode === "all"
      ? '[data-public-chrome]{display:none!important}'
      : '[data-public-chrome="tabbar"]{display:none!important}@media (max-width:1023px){[data-public-chrome="footer"]{display:none!important}}';
  return <style>{css}</style>;
}
