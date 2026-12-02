"use client";

import Link from "next/link";
import { Aperture, Download, Paintbrush, Shield, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const workflow = [
  {
    id: "capture",
    label: "Capture or import",
    icon: Aperture,
    body: "Use your camera, bring photos from your device, or try the bundled samples.",
    image: "/previews/korean.jpg",
  },
  {
    id: "edit",
    label: "Make it yours",
    icon: Paintbrush,
    body: "Adjust the light and color. Layer type, frames, drawings, and stickers onto the print.",
    image: "/previews/film.jpg",
  },
  {
    id: "export",
    label: "Save or print",
    icon: Download,
    body: "Download an image, export a print PDF, or keep an editable project in your gallery.",
    image: "/previews/instant.jpg",
  },
];

export default function StudioStory() {
  return (
    <>
      <section
        className="landing-section story-section"
        aria-labelledby="story-title"
      >
        <div>
          <h2 id="story-title">From shutter to keepsake.</h2>
          <Tabs defaultValue="capture">
            <TabsList className="story-tabs h-auto">
              {workflow.map(({ id, label, icon: Icon }) => (
                <TabsTrigger className="h-11" key={id} value={id}>
                  <Icon aria-hidden="true" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {workflow.map(({ id, body, image, label }) => (
              <TabsContent className="story-content" key={id} value={id}>
                <p>{body}</p>
                <img
                  src={image}
                  loading="lazy"
                  alt={`Sample photo print for ${label.toLowerCase()}`}
                />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </section>
      <section
        className="landing-section privacy-section"
        aria-labelledby="privacy-heading"
      >
        <Shield aria-hidden="true" />
        <div>
          <h2 id="privacy-heading">A private darkroom.</h2>
          <p>
            Camera frames, edits, and saved projects stay in this browser. Take
            your work with you by downloading a photo or project backup.
          </p>
        </div>
        <div className="privacy-offline">
          <WifiOff aria-hidden="true" />
          <p>Work offline once the studio finishes preparing on your device.</p>
        </div>
      </section>
      <section
        className="landing-section faq-section"
        aria-labelledby="faq-title"
      >
        <h2 id="faq-title">Good to know.</h2>
        <Accordion type="single" collapsible>
          <AccordionItem value="camera">
            <AccordionTrigger>Can I use it without a camera?</AccordionTrigger>
            <AccordionContent>
              Yes. Import photos from your device or open the demo to use the
              bundled samples.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="print">
            <AccordionTrigger>Can I print my photo strip?</AccordionTrigger>
            <AccordionContent>
              Open the export options and choose Print PDF. Select the paper
              size, copies, and crop marks.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="gallery">
            <AccordionTrigger>Where do my projects live?</AccordionTrigger>
            <AccordionContent>
              Projects are stored locally in this browser. Download a project
              backup before clearing site data or moving to another device.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Button asChild className="mt-6 h-12">
          <Link href="/studio" prefetch={false}>
            Open studio <Aperture aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </>
  );
}
