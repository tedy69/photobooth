"use client";

import { useState } from "react";
import Link from "next/link";
import { Aperture, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import { publicCopy } from "@/lib/translations/public";
import { useLanguage } from "@/hooks/use-language";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const looks = [
  { label: "original", filter: "none" },
  { label: "film", filter: "sepia(.26) saturate(.78) contrast(1.12)" },
  { label: "mono", filter: "grayscale(1) contrast(1.12)" },
] as const;

export default function StudioStory() {
  const [look, setLook] = useState<(typeof looks)[number]>(looks[0]);
  const { language, copy: studio } = useLanguage();
  const copy = publicCopy[language];

  return (
    <>
      <section
        className="landing-section story-section"
        aria-labelledby="story-title"
      >
        <div className="story-controls">
          <h2 id="story-title">{copy.storyTitle}</h2>
          <p>{copy.storyIntro}</p>
          <div
            className="story-tabs"
            role="group"
            aria-label={copy.storyFilters}
          >
            {looks.map((preset) => (
              <Button
                variant={look === preset ? "secondary" : "ghost"}
                className="h-11"
                key={preset.label}
                aria-pressed={look === preset}
                onClick={() => setLook(preset)}
              >
                {copy[preset.label]}
              </Button>
            ))}
          </div>
          <Button asChild variant="outline" className="h-11">
            <Link href="/demo" prefetch={false}>
              {copy.tryDemo}
            </Link>
          </Button>
        </div>
        <div className="story-photo">
          <BlurFade key={look.label}>
            <img
              src="/samples/02.jpg"
              loading="lazy"
              width="600"
              height="600"
              alt={`${copy.samplePortrait} · ${copy[look.label]}`}
              style={{ filter: look.filter }}
            />
          </BlurFade>
        </div>
      </section>
      <section
        className="landing-section faq-section"
        aria-labelledby="faq-title"
      >
        <div className="privacy-note">
          <LockKeyhole aria-hidden="true" />
          <h2>{copy.privacyTitle}</h2>
          <p>{copy.privacyIntro}</p>
        </div>
        <div>
          <h2 id="faq-title">{copy.faqTitle}</h2>
          <Accordion type="single" collapsible>
            <AccordionItem value="camera">
              <AccordionTrigger>{copy.faqCamera}</AccordionTrigger>
              <AccordionContent>{copy.faqCameraAnswer}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="print">
              <AccordionTrigger>{copy.faqPrint}</AccordionTrigger>
              <AccordionContent>{copy.faqPrintAnswer}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="gallery">
              <AccordionTrigger>{copy.faqGallery}</AccordionTrigger>
              <AccordionContent>{copy.faqGalleryAnswer}</AccordionContent>
            </AccordionItem>
          </Accordion>
          <Button asChild className="mt-5 h-11">
            <Link href="/studio" prefetch={false}>
              <Aperture aria-hidden="true" /> {studio.studio}
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
