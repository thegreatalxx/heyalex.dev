"use client";

import { christmasConfig, isChristmasSeason } from "@/config/christmas";

import { HeaderActions } from "@/components/shared/header-actions";
import { Logo } from "@/components/shared/logo";
import { NavAnchor, siteNavigationItems, isNavigationItemActive } from "@/components/shared/site-navigation";
import { navigationConfig } from "@/config/navigation";
import { heroConfig } from "@/config/hero";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import styles from "./site-header.module.css";

export function SiteHeader() {
  const pathname = usePathname();
  // Past the skyline, the header gets a solid strip so the text links stay
  // readable over the content scrolling beneath them.
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const update = () => setSolid(window.scrollY > window.innerHeight * 0.6);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  return (
    <header data-solid={solid || pathname !== "/" || undefined} className="pointer-events-none sticky top-3 z-40 mx-auto -mb-11 flex h-11 w-full max-w-[var(--frame-max-w)] items-center justify-between gap-4 px-6 sm:top-4">
      <nav
        aria-label={navigationConfig.label}
        className={cn(styles.headerReveal, "no-js-visible pointer-events-auto flex items-center gap-2")}
      >
        <Link
          href="/"
          aria-label="Home"
          aria-current={pathname === "/" ? "page" : undefined}
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring",
            styles.homeLink,
          )}
        >
          <span aria-hidden="true" className={styles.logoStage}>
            <Logo size={34} />
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {siteNavigationItems.filter((item) => item.id !== "home").map((item) => {
            const active = isNavigationItemActive(item, pathname);
            return (
              <NavAnchor
                key={item.id}
                item={item}
                aria-current={active ? "location" : undefined}
                data-active={active}
                className={cn(styles.tab, item.id === "components" && styles.accent)}
              >
                <span className={styles.label}>{item.label.toLowerCase()}</span>
              </NavAnchor>
            );
          })}
        </div>
        <a
          href={navigationConfig.openToWork.href}
          title={heroConfig.description}
          className={styles.openToWork}
        >
          <span aria-hidden="true" className={styles.openDot} />
          {navigationConfig.openToWork.label}
          <SeasonGreeting />
        </a>
      </nav>
      <HeaderActions />
    </header>
  );
}

const noSubscribe = () => () => {};

/* " · merry christmas" after the pill's label in season. Decided in the browser
   (the server's prerendered copy never has it), and left out on phones, where
   the header has no room for it. */
function SeasonGreeting() {
  const show = useSyncExternalStore(noSubscribe, () => isChristmasSeason(), () => false);
  if (!show) return null;
  return <span className="hidden sm:inline"> · {christmasConfig.greeting}</span>;
}
