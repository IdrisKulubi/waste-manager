import type { MetadataRoute } from "next"
import { SITE } from "@/lib/site"

/** The only public, indexable page is the sign-in page. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL("/login", SITE.url).toString(), changeFrequency: "yearly", priority: 1 }]
}
