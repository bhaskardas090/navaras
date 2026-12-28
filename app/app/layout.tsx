import type { Metadata, Viewport } from "next";
import FirebaseAnalytics from "@/components/FirebaseAnalytics";
import AppShell from "@/components/app/AppShell";
import { FIRST_PAINT } from "@/lib/app/look";
import "./app.css";

/** The installed app's screens. Search engines are sent to the website's pages, which say the same things. */
export const metadata: Metadata = {
  title: { default: "Navaras", template: "%s — Navaras" },
  robots: { index: false, follow: true },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf3e4" },
    { media: "(prefers-color-scheme: dark)", color: "#1a0a0f" },
  ],
};

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: FIRST_PAINT }} />
      <FirebaseAnalytics />
      <AppShell>{children}</AppShell>
    </>
  );
}
