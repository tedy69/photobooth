import PhotoBooth from "@/components/photo-booth";
import Link from "next/link";
import { studioPages } from "@/lib/studio-pages";
import type { Metadata } from "next";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <PhotoBooth />
      <nav
        className="studio-guide studio-guide-links"
        aria-label="Start with a layout"
      >
        {Object.entries(studioPages).map(([slug, page]) => (
          <Link key={slug} href={`/${slug}`}>
            {page.title}
          </Link>
        ))}
      </nav>
    </>
  );
}
