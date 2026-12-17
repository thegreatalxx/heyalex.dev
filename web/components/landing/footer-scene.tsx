"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import generated from "@/config/heyalex.generated.json";
import { navigationItems } from "@/config/navigation";
import { projectsConfig } from "@/config/projects";
import { socialsConfig } from "@/config/socials";
import { footerClientConfig as footerConfig } from "@/config/site-client";
import styles from "./footer-scene.module.css";
import { FooterWordmark } from "@/components/landing/footer-wordmark";

const FooterEarth = dynamic(
  () => import("@/components/landing/footer-earth").then((mod) => mod.FooterEarth),
  { ssr: false },
);

const resume = generated.resume;
const email = socialsConfig.find((s) => s.enabled && s.action === "mailto");
const elsewhere = socialsConfig
  .filter((s) => s.enabled && s.action !== "mailto")
  .sort((a, b) => a.order - b.order);
const siteLinks = navigationItems.filter((item) => item.id !== "home").sort((a, b) => a.order - b.order);
const workLinks = projectsConfig.filter((p) => p.enabled).sort((a, b) => a.order - b.order);

const linkClass =
  "inline-flex min-h-8 items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-foreground">{title}</h2>
      <ul className="mt-3 space-y-0.5 text-sm">{children}</ul>
    </nav>
  );
}

export function FooterScene({ children }: { children?: ReactNode }) {
  const stackRef = useRef<HTMLDivElement>(null);
  const earthStageRef = useRef<HTMLDivElement>(null);
  const earthParallaxRef = useRef<HTMLDivElement>(null);
  const [stackVisible, setStackVisible] = useState(false);
  const [earthVisible, setEarthVisible] = useState(false);
  const [earthMounted, setEarthMounted] = useState(false);

  useEffect(() => {
    const stackNode = stackRef.current;
    const earthNode = earthStageRef.current;
    if (typeof IntersectionObserver === "undefined") {
      const id = window.requestAnimationFrame(() => {
        setStackVisible(true);
        setEarthVisible(true);
        setEarthMounted(true);
      });
      return () => window.cancelAnimationFrame(id);
    }
    const watch = (node: Element | null, options: IntersectionObserverInit, done: () => void) => {
      if (!node) return null;
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          done();
          observer.disconnect();
        }
      }, options);
      observer.observe(node);
      return observer;
    };
    const observers = [
      watch(stackNode, { rootMargin: "0px 0px -80px 0px", threshold: 0.15 }, () => setStackVisible(true)),
      watch(earthNode, { rootMargin: "400px 0px" }, () => setEarthMounted(true)),
      watch(earthNode, { rootMargin: "0px 0px -80px 0px", threshold: 0.1 }, () => setEarthVisible(true)),
    ];
    return () => {
      for (const observer of observers) observer?.disconnect();
    };
  }, []);

  const resetEarth = () => {
    const node = earthParallaxRef.current;
    if (!node) return;
    node.style.setProperty("--earth-x", "0px");
    node.style.setProperty("--earth-y", "0px");
  };

  const year = new Date().getFullYear();

  return (
    <footer data-footer-reveal="" className="relative w-full overflow-hidden border-t border-dashed bg-background">
      <noscript>
        <style>{`[data-footer-reveal] [data-reveal] { opacity: 1 !important; transform: none !important; filter: none !important; }`}</style>
      </noscript>
      <div
        ref={stackRef}
        data-visible={stackVisible ? "true" : undefined}
        className={`${styles.stack} relative z-10 mx-auto max-w-[var(--frame-max-w)] px-6 pt-12 sm:pt-14`}
      >
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
          <div data-reveal="" className={styles.item} style={{ "--item-delay": "0ms" } as CSSProperties}>
            <p className="text-balance font-serif text-3xl italic leading-tight text-foreground sm:text-4xl">
              {footerConfig.quote}
            </p>
            <p className="mt-5 max-w-[40ch] text-sm text-muted-foreground">
              {resume.looking}. {resume.availability} {footerConfig.contactLine}
            </p>
            {email ? (
              <a
                href={`${email.href}?subject=${encodeURIComponent(footerConfig.emailSubject)}`}
                className="mt-3 inline-flex min-h-11 items-center border border-dashed px-4 font-mono text-sm text-foreground transition-colors hover:border-foreground"
              >
                {email.handle}
              </a>
            ) : null}
          </div>

          <div
            data-reveal=""
            className={`${styles.item} grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4`}
            style={{ "--item-delay": "120ms" } as CSSProperties}
          >
            <Column title={footerConfig.columns.site}>
              {siteLinks.map((item) => (
                <li key={item.id}>
                  {item.fullPage ? (
                    <a href={item.href} className={linkClass}>{item.label}</a>
                  ) : (
                    <Link href={item.href} className={linkClass}>{item.label}</Link>
                  )}
                </li>
              ))}
              {footerConfig.moreLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={linkClass}>{link.label}</a>
                </li>
              ))}
            </Column>
            <Column title={footerConfig.columns.work}>
              {workLinks.map((project) => (
                <li key={project.id}>
                  <Link href={`/work/${project.id}`} className={linkClass}>{project.title}</Link>
                </li>
              ))}
            </Column>
            <Column title={footerConfig.columns.elsewhere}>
              {elsewhere.map((social) => (
                <li key={social.id}>
                  <a href={social.href} target="_blank" rel="noreferrer" className={linkClass}>
                    {social.platform}
                  </a>
                </li>
              ))}
            </Column>
            <Column title={footerConfig.columns.agents}>
              {footerConfig.agentLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={linkClass}>{link.label}</a>
                </li>
              ))}
            </Column>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-dashed py-5 font-mono text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {resume.name} · {resume.place}
          </p>
          <p className="flex flex-wrap gap-x-3">
            <a href={footerConfig.source.href} target="_blank" rel="noreferrer" className="transition-colors hover:text-foreground">
              {footerConfig.source.label}
            </a>
          </p>
        </div>
        {/* out to the frame's edges (past the column's padding) */}
        <div className="-mx-6 mt-12 sm:mt-14">
          <FooterWordmark text={footerConfig.wordmark} />
        </div>
      </div>

      <div
        ref={earthStageRef}
        aria-hidden="true"
        data-reveal=""
        data-visible={earthVisible ? "true" : undefined}
        onPointerMove={(event) => {
          if (event.pointerType === "touch") return;
          const node = earthParallaxRef.current;
          if (!node) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
          const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
          node.style.setProperty("--earth-x", `${(horizontal * 12).toFixed(2)}px`);
          node.style.setProperty("--earth-y", `${(vertical * 6).toFixed(2)}px`);
        }}
        onPointerLeave={resetEarth}
        onPointerCancel={resetEarth}
        className={`${styles.earthStage} relative z-[60] -mt-[4vw] h-[240px] select-none overflow-hidden sm:h-[320px] lg:-mt-[min(3.5vw,3rem)]`}
      >
        <div ref={earthParallaxRef} className={`${styles.earthParallax} relative h-full w-full origin-bottom`}>
          {earthMounted ? <FooterEarth /> : null}
        </div>
        {children ? (
          <div className="absolute inset-x-4 top-1/2 z-10 flex -translate-y-1/2 justify-center">{children}</div>
        ) : null}
      </div>
    </footer>
  );
}
