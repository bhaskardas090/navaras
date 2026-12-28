import type { MetadataRoute } from "next";
import { APP_ABHYAS, APP_HUB, APP_PATH, APP_TALA } from "@/lib/app/paths";
import { SITE_NAME } from "@/lib/seo";

/** What a phone needs to install the site as an app: its name, icons and colours. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Navaras — Indian Classical Dance",
    short_name: SITE_NAME,
    description: "Learn the Natyashastra in simple words, and practise every tala with a free metronome.",
    lang: "en",
    // The app opens on its own screens (app/app), not on the website's pages. The id stays "/", so apps
    // installed before are updated instead of being taken for another app.
    start_url: APP_PATH,
    scope: "/",
    display: "standalone",
    background_color: "#fbf3e4",
    theme_color: "#fffbf3",
    categories: ["education", "music"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android cuts these to the phone's icon shape, so the logo sits well inside the edges.
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Tala metronome", short_name: "Metronome", url: APP_TALA },
      { name: "Natyashastra Hub", short_name: "Hub", url: APP_HUB },
      { name: "Abhyas practice journal", short_name: "Abhyas", url: APP_ABHYAS },
    ].map((s) => ({ ...s, icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] })),
  };
}
