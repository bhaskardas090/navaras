"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type MouseEvent, type ReactNode } from "react";
import LearnerProvider from "@/components/hub/LearnerProvider";
import { showLook } from "@/lib/app/look";
import { APP_ABHYAS, APP_ABOUT, APP_CLASS, APP_HUB, APP_LEARNING, APP_PATH, APP_PROFILE, APP_TALA, APP_WELCOME, toApp } from "@/lib/app/paths";
import { openedInApp } from "@/lib/install";
import { Icon, type IconName } from "./icons";
import JournalProvider from "./Journal";
import PortalProvider, { usePortal } from "./portal/Portal";

type Tab = { href: string; label: string; icon: IconName; side?: boolean; within?: string };

/** `side`: only in a laptop's menu. A phone's bar has room for five, so there the tab named in `within` leads to it. */
const TABS: Tab[] = [
  { href: APP_PATH, label: "Home", icon: "home" },
  { href: APP_HUB, label: "Hub", icon: "hub" },
  { href: APP_LEARNING, label: "My learning", icon: "learning", side: true, within: APP_HUB },
  { href: APP_TALA, label: "Tala", icon: "tala" },
  { href: APP_ABHYAS, label: "Abhyas", icon: "pen" },
  { href: APP_PROFILE, label: "Profile", icon: "user" },
  { href: APP_ABOUT, label: "About us", icon: "info", side: true, within: APP_PROFILE },
];

/** For the teacher and their students: My class comes after Home, and on a phone Profile moves to a round button on both. */
const CLASS_TABS: Tab[] = TABS.flatMap((t) => (t.href === APP_PATH ? [t, { href: APP_CLASS, label: "My class", icon: "class" as const }] : t.href === APP_PROFILE ? { ...t, side: true, within: APP_PATH } : t.href === APP_ABOUT ? { ...t, within: APP_PATH } : t));

function Tabs({ pathname }: { pathname: string }) {
  const { member } = usePortal();
  const tabs = member ? CLASS_TABS : TABS;
  return (
    <div className="ap-tabs">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} data-side={t.side} data-within={tabs.some((x) => x.within === t.href && x.href === pathname) || undefined} aria-current={(t.href === APP_PATH ? pathname === t.href : pathname.startsWith(t.href)) ? "page" : undefined}>
          <span>
            <Icon name={t.icon} size={23} />
          </span>
          {t.label}
        </Link>
      ))}
    </div>
  );
}

/**
 * The app around its screens: tabs along the bottom on a phone, and down the side on a laptop.
 * A section, lesson, quiz or class has the phone's whole screen, with a back button of its own.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const welcome = pathname === APP_WELCOME;
  const whole = pathname.startsWith(`${APP_HUB}/`) || pathname.startsWith(`${APP_CLASS}/`);

  useEffect(() => {
    // Not in development: the offline page would hide a stopped dev server.
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
    openedInApp();
    const night = matchMedia("(prefers-color-scheme: dark)");
    const change = () => showLook();
    night.addEventListener("change", change);
    return () => night.removeEventListener("change", change);
  }, []);

  // Each new page brings its own status bar colour with it.
  useEffect(() => showLook(), [pathname]);

  /** Links written in lessons point at the website; inside the app they open the app's own screens. */
  const follow = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest("a");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin) return;
    const to = toApp(a.pathname + a.search + a.hash);
    if (!to) return;
    e.preventDefault();
    router.push(to);
  };

  return (
    <LearnerProvider>
      <JournalProvider>
        <PortalProvider>
          <div className="ap" data-welcome={welcome || undefined} data-whole={whole || undefined} onClick={follow}>
            {!welcome && (
              <nav className="ap-nav" aria-label="App">
                <Link href={APP_PATH} className="ap-brand">
                  <img src="/images/logo.png" alt="" width={42} height={42} />
                  Navaras
                </Link>
                <Tabs pathname={pathname} />
              </nav>
            )}
            <main className="ap-main" key={pathname}>
              {children}
            </main>
          </div>
        </PortalProvider>
      </JournalProvider>
    </LearnerProvider>
  );
}
