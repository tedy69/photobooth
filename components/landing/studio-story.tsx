"use client";

import { useState } from "react";
import Link from "next/link";
import { Aperture, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const looks = [
  { label: "Original", filter: "none" },
  { label: "Film", filter: "sepia(.26) saturate(.78) contrast(1.12)" },
  { label: "Mono", filter: "grayscale(1) contrast(1.12)" },
] as const;

export default function StudioStory() {
  const [look, setLook] = useState<(typeof looks)[number]>(looks[0]);

  return (
    <>
      <section
        className="landing-section story-section"
        aria-labelledby="story-title"
      >
        <div className="story-controls">
          <h2 id="story-title">Give it a different look.</h2>
          <p>
            Try a filter on this sample photo, then make a strip of your own.
          </p>
          <div
            className="story-tabs"
            role="group"
            aria-label="Sample photo filters"
          >
            {looks.map((preset) => (
              <Button
                variant={look === preset ? "secondary" : "ghost"}
                className="h-11"
                key={preset.label}
                aria-pressed={look === preset}
                onClick={() => setLook(preset)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Button asChild variant="outline" className="h-11">
            <Link href="/demo" prefetch={false}>
              Try the photo demo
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
              alt={`Sample portrait · ${look.label}`}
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
          <h2>Your photos stay yours.</h2>
          <p>
            Camera frames, edits, and saved projects stay in this browser. You
            can keep working offline once the studio is ready.
          </p>
        </div>
        <div>
          <h2 id="faq-title">Good to know</h2>
          <Accordion type="single" collapsible>
            <AccordionItem value="camera">
              <AccordionTrigger>
                Can I use it without a camera?
              </AccordionTrigger>
              <AccordionContent>
                Yes. Upload photos from your device or open the demo to use the
                bundled samples.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="print">
              <AccordionTrigger>Can I print my photo strip?</AccordionTrigger>
              <AccordionContent>
                Choose Print in the export dialog. You can set the paper size,
                copies, and crop marks.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="gallery">
              <AccordionTrigger>Where do my projects live?</AccordionTrigger>
              <AccordionContent>
                Projects are stored in this browser. Download a backup before
                clearing site data or moving to another device.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Button asChild className="mt-5 h-11">
            <Link href="/studio" prefetch={false}>
              <Aperture aria-hidden="true" /> Photo studio
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
