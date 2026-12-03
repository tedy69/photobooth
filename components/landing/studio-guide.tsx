"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { studioPages } from "@/lib/studio-pages";
import { getStudioPageCopy, type StudioPageSlug } from "@/lib/translations/studio-pages";

const routes = Object.keys(studioPages) as StudioPageSlug[];

export default function StudioGuide({ slug }: { slug: StudioPageSlug }) {
  const { language } = useLanguage();
  const copy = getStudioPageCopy(language, slug);
  return (
    <section className="studio-guide" aria-labelledby="studio-instructions">
      <h2 id="studio-instructions">{copy.guide}</h2>
      <p>{copy.instructions}</p>
      <nav aria-label={copy.other}>
        <Link href="/">{copy.all}</Link>
        {routes.filter((route) => route !== slug).map((route) => (
          <Link key={route} href={`/${route}`}>{getStudioPageCopy(language, route).title}</Link>
        ))}
      </nav>
    </section>
  );
}
