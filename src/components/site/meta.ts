import type { Metadata } from "next";

/** Canonical address of the live site (canonical links and Open Graph always point at production). */
const ORIGIN = "https://intelqa.com";

/** Metadata for a marketing page: title, description, canonical and Open Graph in one place. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  const url = `${ORIGIN}${path === "/" ? "/" : path}`;
  return {
    metadataBase: new URL(ORIGIN),
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: "IntelQA", title, description, locale: "en_NG" },
    twitter: { card: "summary", title, description },
    robots: { index: true, follow: true },
  };
}
