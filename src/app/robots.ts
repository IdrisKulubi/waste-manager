import type { MetadataRoute } from "next"
import { SITE } from "@/lib/site"

/**
 * Only the sign-in page is public. Everything else needs an account and holds
 * personal data (members, payments), so crawlers are kept out of it.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/login", disallow: "/" },
    sitemap: new URL("/sitemap.xml", SITE.url).toString(),
    host: SITE.url.origin,
  }
}
