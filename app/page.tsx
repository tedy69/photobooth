import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import HeroActions from "@/components/landing/hero-actions";
import PrintScene from "@/components/landing/print-scene";
import StudioStory from "@/components/landing/studio-story";
import TemplateShowcase from "@/components/templates/template-showcase";
import { getStudioTemplate } from "@/engine/composition/templates";

export const metadata: Metadata = {
  title: { absolute: "Photo Booth Studio · Capture, edit, and print" },
  description:
    "A private photo booth for four-cuts, instant prints, and collages. Take or import pictures and make them your own.",
  alternates: { canonical: "/" },
};

export default function Home() {
  const featured = [
    "korean-life4cut",
    "polaroid-single",
    "editorial-film-negative",
    "grid-3x3",
    "4x1",
    "social-ig-story",
    "editorial-magazine",
    "event-wedding",
  ].map((id) => getStudioTemplate(id));
  return (
    <div className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="hero-copy">
          <h1 id="landing-title">
            Make memories <em>worth keeping.</em>
          </h1>
          <p>
            A little photo studio for life’s favorite moments. Capture, edit,
            and keep your photos on your device.
          </p>
          <HeroActions />
          <p className="hero-privacy">
            <ShieldCheck aria-hidden="true" /> Your photos stay in your browser.
          </p>
        </div>
        <PrintScene />
      </section>
      <TemplateShowcase templates={featured} />
      <StudioStory />
    </div>
  );
}
