export const SITE = {
  name: "Thresh",
  tagline: "See how your marketing could turn out before you pay for it",
  description:
    "Thresh shows 50 equally likely results for each way you could spend, keeps every test small, and tells you when to stop. For local businesses, shops, apps and games.",
};

/** Who runs this copy of the site. The privacy page and the terms name them once these are set. */
export const OWNER = { name: process.env.NEXT_PUBLIC_OWNER_NAME?.trim() || null, address: process.env.NEXT_PUBLIC_OWNER_ADDRESS?.trim() || null, email: process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() || null };

/** Public address. Set NEXT_PUBLIC_SITE_URL once you have a domain. */
export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
