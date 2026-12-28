"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { toApp } from "@/lib/app/paths";
import { inApp } from "@/lib/install";

/**
 * On the website's pages: when they are opened inside the installed app, goes to the app's own screen
 * for them. In a browser it does nothing. An iPhone keeps the opening address an app was added with,
 * so apps added before the app had its own screens arrive here too.
 */
export default function OpenInApp() {
  const pathname = usePathname();
  useEffect(() => {
    if (!inApp()) return;
    const to = toApp(pathname + location.search + location.hash);
    if (to) location.replace(to);
  }, [pathname]);
  return null;
}
