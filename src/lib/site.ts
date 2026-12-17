/**
 * Public facts about the site, used for metadata, robots.txt, the sitemap and the
 * web app manifest. The canonical URL comes from the deployment's environment.
 */

function siteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  try {
    return new URL(raw)
  } catch {
    return new URL("http://localhost:3000")
  }
}

export const SITE = {
  name: "Waste Records",
  fullName: "Taita Taveta Waste Records",
  description:
    "The County Government of Taita Taveta's digital waste record and reporting tool: collection trips, MRF intake, sorting, sales, disposal and cooperative members in one place.",
  owner: "County Government of Taita Taveta",
  locale: "en_KE",
  url: siteUrl(),
} as const
