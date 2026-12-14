import { useEffect } from "react";
import SEO from "../seo/pages.json";

export const SITE = "Pinnacle";
export const LANDING_TITLE = "Pinnacle: What if Python was alive?";

const ROUTES: Array<[string, string]> = [
  ["/app/expeditions", "Trials"],
  ["/app/bosses", "Tartarus"],
  ["/app/ascent", "The Ascent"],
  ["/app/profile", "Profile"],
  ["/app/run", "Run"],
  ["/app", "The Record"],
  ["/auth", "Sign in or create an account"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Use"],
  ["/guardian", "Parental consent"],
  ["/birth-date", "Confirm your date of birth"],
];

const PAGES = SEO.pages as Array<{ path: string; title: string; description: string }>;

const ROBOTS = document.head.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "index, follow";

const isKnown = (path: string): boolean =>
  PAGES.some((p) => p.path === path) || ROUTES.some(([p]) => path === p || path.startsWith(p + "/"));

export const applyPageMeta = (pathname: string): void => {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const page = PAGES.find((p) => p.path === clean) ?? PAGES.find((p) => p.path === "/");
  const url = `${SEO.origin}${page && page.path !== "/" ? page.path : "/"}`;
  const set = (sel: string, attr: string, value: string) => {
    const el = document.head.querySelector(sel);
    if (el) el.setAttribute(attr, value);
  };
  if (page) set('meta[name="description"]', "content", page.description);
  set('link[rel="canonical"]', "href", url);
  set('meta[property="og:url"]', "content", url);
  set('meta[name="robots"]', "content", isKnown(clean) ? ROBOTS : "noindex, follow");
};

export const titleFor = (pathname: string): string => {
  if (pathname === "/") return LANDING_TITLE;
  const hit = ROUTES.filter(([p]) => pathname === p || pathname.startsWith(p + "/"))
                    .sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? `${hit[1]} · ${SITE}` : LANDING_TITLE;
};

export const useTitle = (name?: string | null): void => {
  useEffect(() => {
    if (!name) return;
    const had = document.title;
    document.title = `${name} · ${SITE}`;
    return () => { document.title = had; };
  }, [name]);
};
