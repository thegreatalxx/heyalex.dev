"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/* Keeps the browser's toolbar colour (meta theme-color) on the page
   background. The skyline script changes --bg on <html> with the Toronto sun
   phase, so watch that element's style and copy the value across. Runs on
   every route because <html> keeps the last sky colour across client
   navigation, and Next may rewrite the meta tag when the route changes. */
export function ThemeColorSync() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
      if (!bg) return;
      const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
      if (metas.length === 0) {
        const meta = document.createElement("meta");
        meta.name = "theme-color";
        meta.content = bg;
        document.head.append(meta);
        return;
      }
      metas.forEach((meta) => {
        if (meta.content !== bg) meta.content = bg;
      });
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
