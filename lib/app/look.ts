/**
 * The app's two looks: beige by day, maroon by night. It follows the phone or computer unless the
 * person chooses one in Profile. Browser only; the colours are in app/app/app.css.
 */
export type Look = "auto" | "light" | "dark";

const KEY = "navaras:app-look";
/** The ground of each look, for the phone's status bar. */
const GROUND = { light: "#fbf3e4", dark: "#1a0a0f" };

export const isDark = () => matchMedia("(prefers-color-scheme: dark)").matches;

export function savedLook(): Look {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark") return v;
  } catch {}
  return "auto";
}

/** Paints the page in the chosen look. */
export function showLook(look = savedLook()) {
  const mode = look === "auto" ? (isDark() ? "dark" : "light") : look;
  document.documentElement.dataset.appMode = mode;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", GROUND[mode]));
}

export function saveLook(look: Look) {
  try {
    if (look === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, look);
  } catch {}
  showLook(look);
}

const WELCOMED = "navaras:app-welcomed";
export function markWelcomed() {
  try {
    localStorage.setItem(WELCOMED, "1");
  } catch {}
}

/**
 * Runs before the first paint: the look, so the page never flashes the other one, and the Welcome
 * screen the first time the app is opened. With storage blocked there is no Welcome, or it would come every time.
 */
export const FIRST_PAINT = `(function(){var l,w;try{l=localStorage.getItem("${KEY}");w=localStorage.getItem("${WELCOMED}")}catch(e){w="1"}
document.documentElement.dataset.appMode=l==="dark"||(l!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
if(!w&&location.pathname==="/app")location.replace("/app/welcome")})()`;
