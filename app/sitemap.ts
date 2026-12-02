import type { MetadataRoute } from "next";
import { STUDIO_ORIGIN, studioPages } from "@/lib/studio-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/studio",
    "/templates",
    "/demo",
    "/support",
    "/privacy",
    "/terms",
    ...Object.keys(studioPages).map((slug) => `/${slug}`),
  ].map((path) => ({ url: `${STUDIO_ORIGIN}${path}` }));
}
