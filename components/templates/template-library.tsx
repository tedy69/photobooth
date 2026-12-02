"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdaptiveDialog } from "@/components/shared/adaptive-dialog";
import { Input } from "@/components/ui/input";
import TemplateArtwork from "./template-artwork";
import { templatePreviews } from "@/lib/template-previews";
import type { StudioTemplate, TemplateCategory } from "@/types/studio";

const categories: Array<{
  value: TemplateCategory | "all" | "featured" | "film" | "cute";
  label: string;
}> = [
  { value: "featured", label: "Featured" },
  { value: "all", label: "All" },
  { value: "korean", label: "Korean" },
  { value: "classic", label: "Classic" },
  { value: "film", label: "Film" },
  { value: "polaroid", label: "Polaroid" },
  { value: "cute", label: "Cute" },
  { value: "grid", label: "Collage" },
  { value: "social", label: "Social" },
  { value: "events", label: "Occasions" },
  { value: "custom", label: "Custom" },
];

export default function TemplateLibrary({
  templates,
}: {
  templates: StudioTemplate[];
}) {
  const [category, setCategory] =
    useState<(typeof categories)[number]["value"]>("featured");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<StudioTemplate | null>(null);
  const [customTemplates, setCustomTemplates] = useState<StudioTemplate[]>([]);
  useEffect(() => {
    if (category !== "custom") return;
    let active = true;
    void import("@/storage/repositories")
      .then(({ listCustomTemplates }) => listCustomTemplates())
      .then((items) => {
        if (active) setCustomTemplates(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [category]);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...templates, ...customTemplates].filter((template) => {
      const matches =
        category === "all" ||
        (category === "featured" &&
          (term || Object.hasOwn(templatePreviews, template.id))) ||
        category === template.category ||
        (category === "film" && template.tags.includes("film")) ||
        (category === "cute" &&
          template.tags.some((tag) => tag === "pastel" || tag === "birthday"));
      return (
        matches &&
        (!term ||
          [template.name, template.description, ...template.tags].some((s) =>
            s.toLowerCase().includes(term),
          ))
      );
    });
  }, [category, query, templates, customTemplates]);

  return (
    <div className="template-library">
      <header>
        <h1>Find your layout.</h1>
        <p>From four-cuts to collages. Pick a layout and make it yours.</p>
      </header>
      <div className="template-search">
        <label className="relative max-w-sm min-w-0 grow">
          <Search
            className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className="h-11 pl-9"
            type="search"
            placeholder="Search templates"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search templates"
          />
        </label>
        <Button asChild variant="outline" className="h-11">
          <Link href="/studio?builder=1#custom-template" prefetch={false}>
            <Plus aria-hidden="true" /> Create template
          </Link>
        </Button>
      </div>
      <div
        className="template-categories"
        aria-label="Template categories"
        role="group"
      >
        {categories.map(({ value, label }) => (
          <Button
            key={value}
            variant={category === value ? "secondary" : "ghost"}
            className="h-11"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="template-grid grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
        {results.map((template) => (
          <button
            type="button"
            className="showcase-card w-full text-left"
            key={template.id}
            onClick={() => setSelected(template)}
          >
            <div
              className="showcase-art"
              data-category={template.category}
              aria-hidden="true"
            >
              <TemplateArtwork template={template} />
            </div>
            <div className="showcase-info">
              <div>
                <h2>{template.name}</h2>
                <p>
                  {template.photoCount}{" "}
                  {template.photoCount === 1 ? "photo" : "photos"}
                </p>
              </div>
              <ArrowUpRight aria-hidden="true" />
            </div>
          </button>
        ))}
      </div>
      {!results.length && (
        <p role="status" className="py-10 text-muted-foreground">
          {category === "custom" && !query
            ? "Custom layouts you make in the studio will appear here."
            : "No templates match. Try a different name or category."}
        </p>
      )}
      <AdaptiveDialog
        title={selected?.name ?? "Template preview"}
        description={
          selected?.description ?? "View this layout with sample photos."
        }
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        {selected && (
          <div className="template-detail">
            <div className="showcase-art" data-category={selected.category}>
              <TemplateArtwork template={selected} />
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {selected.photoCount} photos · {selected.geometry.width} ×{" "}
              {selected.geometry.height} px · {selected.sizeLabel}
            </p>
            <Button asChild className="h-11">
              <Link href={`/studio?template=${selected.id}`} prefetch={false}>
                Use this template <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </AdaptiveDialog>
    </div>
  );
}
