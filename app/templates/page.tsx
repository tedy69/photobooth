import type { Metadata } from "next";
import TemplateLibrary from "@/components/templates/template-library";
import { ALL_STUDIO_TEMPLATES } from "@/engine/composition/templates";

export const metadata: Metadata = {
  title: "Photo templates",
  description:
    "Browse four-cut photo strips, instant photos, film layouts, and collages.",
  alternates: { canonical: "/templates" },
};

export default function TemplatesPage() {
  return <TemplateLibrary templates={ALL_STUDIO_TEMPLATES} />;
}
