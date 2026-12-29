import { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/metadata";

// robots.txt `disallow` entries are literal path prefixes, not patterns, so
// `/profile` matches the (non-existent) root path but never the real routes:
// every page in this app lives under a locale segment. Listing only the
// locale-less form left /en/profile and /ar/profile crawlable, and each hit is
// a function invocation rather than a CDN hit.
export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin/",
          "/profile",
          "/en/profile",
          "/ar/profile",
          "/en/auth",
          "/ar/auth",
          "/en/chat",
          "/ar/chat",
        ],
      },
      { userAgent: "AhrefsBot", disallow: "/" },
      { userAgent: "SemrushBot", disallow: "/" },
      { userAgent: "SERankingBacklinksBot", disallow: "/" },
      { userAgent: "MJ12bot", disallow: "/" },
      { userAgent: "DotBot", disallow: "/" },
      { userAgent: "KeenableBot", disallow: "/" },
      { userAgent: "BLEXBot", disallow: "/" },
      { userAgent: "DataForSeoBot", disallow: "/" },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
