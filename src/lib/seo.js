import { headers } from "next/headers";
import { fetchSettingsMap } from "./settings";

import { FALLBACK_SITE_NAME, SEO_SETTING_KEYS } from "./seo-keys";

export { FALLBACK_SITE_NAME, SEO_SETTING_KEYS };

const SEO_CACHE_TTL = 60 * 1000;

let seoCache = null;
let seoCacheAt = 0;

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
}

/** Varsayılan paylaşım görseli (src/app/og/route.js). */
export const DEFAULT_OG_IMAGE_PATH = "/og";

/**
 * P14-B02: NEXT_PUBLIC_SITE_URL yoksa adres isteğin host bilgisinden
 * kurulur; canonical ve og:url her ortamda üretilir.
 */
export async function resolveSiteUrl() {
  const configured = siteUrl();
  if (configured) return configured;
  try {
    const requestHeaders = await headers();
    const host =
      requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    if (!host) return "";
    const proto =
      requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
    return `${proto}://${host.split(",")[0].trim()}`;
  } catch {
    return "";
  }
}

/** SEO ayarlarını okur (istek başına bir kez, kısa süreli önbellekle). */
export async function getSeoSettings() {
  if (seoCache && Date.now() - seoCacheAt < SEO_CACHE_TTL) {
    return seoCache;
  }
  let settings = {};
  try {
    settings = (await fetchSettingsMap()) ?? {};
  } catch {
    settings = {};
  }
  const read = (key) => String(settings[key] ?? "").trim();
  const seo = {};
  for (const [name, key] of Object.entries(SEO_SETTING_KEYS)) {
    seo[name] = read(key);
  }
  seo.siteTitle = seo.siteTitle || FALLBACK_SITE_NAME;
  seoCache = seo;
  seoCacheAt = Date.now();
  return seo;
}

// "A | B | A" gibi tekrarlı başlıkları tekilleştirir ve site adını sona ekler.
function resolveTitle(rawTitle, siteName) {
  if (!rawTitle) return siteName;
  // P13-B08: site adı da "|" içerebilir ("Danışmanlık | Profesyonel ..."),
  // parçalarına ayrılmazsa tekrar eden ifade tekilleşmez.
  const parts = [...rawTitle.split("|"), ...String(siteName ?? "").split("|")]
    .map((part) => part.trim())
    .filter(Boolean);
  const unique = parts.filter(
    (part, index) =>
      parts.findIndex((p) => p.toLocaleLowerCase("tr") === part.toLocaleLowerCase("tr")) === index
  );
  return unique.join(" | ");
}

/**
 * Next.js Metadata nesnesi üretir. `title`/`description` verilmezse
 * ayarlardaki site geneli değerlerle doldurulur.
 */
export async function buildMetadata({
  title,
  description,
  keywords,
  image,
  path,
  type = "website",
} = {}) {
  const seo = await getSeoSettings();
  const resolvedTitle = resolveTitle(title, seo.siteTitle);
  const resolvedDescription = description || seo.siteDescription || undefined;
  const resolvedKeywords =
    [keywords, seo.defaultKeywords].filter(Boolean).join(", ") || undefined;
  const base = await resolveSiteUrl();
  const resolvedImage =
    image ||
    seo.ogImage ||
    (base ? `${base}${DEFAULT_OG_IMAGE_PATH}` : DEFAULT_OG_IMAGE_PATH);
  const url = path && base ? `${base}${path}` : undefined;

  return {
    title: resolvedTitle,
    description: resolvedDescription,
    keywords: resolvedKeywords,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      title: resolvedTitle,
      description: resolvedDescription,
      url,
      siteName: seo.siteTitle,
      type,
      locale: "tr_TR",
      images: [resolvedImage],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedTitle,
      description: resolvedDescription,
      images: [resolvedImage],
    },
  };
}
