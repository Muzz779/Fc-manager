import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/how-it-decides", "/benchmarks", "/examples", "/privacy", "/terms"].map((p) => ({ url: `${siteUrl()}${p}` }));
}
