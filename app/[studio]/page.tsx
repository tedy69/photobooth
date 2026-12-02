import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PhotoBooth from "@/components/photo-booth";
import { STUDIO_ORIGIN, studioPages } from "@/lib/studio-pages";

type Props = { params: Promise<{ studio: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(studioPages).map((studio) => ({ studio }));
}

async function getPage(params: Props["params"]) {
  const { studio } = await params;
  if (!Object.hasOwn(studioPages, studio)) notFound();
  return { studio, page: studioPages[studio as keyof typeof studioPages] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { studio, page } = await getPage(params);
  const url = `/${studio}`;
  return {
    title: page.title,
    description: page.intro,
    alternates: { canonical: url },
    openGraph: {
      title: page.title,
      description: page.intro,
      url,
      images: ["/og-image.svg"],
    },
  };
}

export default async function StudioPage({ params }: Props) {
  const { studio, page } = await getPage(params);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: page.title,
    description: page.intro,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    url: `${STUDIO_ORIGIN}/${studio}`,
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <PhotoBooth
        initialTemplateId={page.templateId}
        title={page.title}
        intro={page.intro}
      />
      <section className="studio-guide" aria-labelledby="studio-instructions">
        <h2 id="studio-instructions">Using this layout</h2>
        <p>{page.instructions}</p>
        <nav aria-label="Other photo layouts">
          <Link href="/">All layouts</Link>
          {Object.entries(studioPages)
            .filter(([slug]) => slug !== studio)
            .map(([slug, other]) => (
              <Link key={slug} href={`/${slug}`}>
                {other.title}
              </Link>
            ))}
        </nav>
      </section>
    </>
  );
}
