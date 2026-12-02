import type { MetadataRoute } from "next";
import { STUDIO_ORIGIN } from "@/lib/studio-pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${STUDIO_ORIGIN}/sitemap.xml`,
  };
}
