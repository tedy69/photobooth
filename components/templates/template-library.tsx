"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import TemplateArtwork from "./template-artwork";
import type { StudioTemplate, TemplateCategory } from "@/types/studio";

const categories: Array<{
  value: TemplateCategory | "all" | "film";
  label: string;
}> = [
  { value: "all", label: "All layouts" },
  { value: "korean", label: "Four-cuts" },
  { value: "classic", label: "Classic" },
  { value: "polaroid", label: "Instant" },
  { value: "film", label: "Film" },
  { value: "grid", label: "Collage" },
  { value: "social", label: "Social" },
  { value: "editorial", label: "Editorial" },
  { value: "events", label: "Events" },
];

export default function TemplateLibrary({
  templates,
}: {
  templates: StudioTemplate[];
}) {
  const [category, setCategory] =
    useState<(typeof categories)[number]["value"]>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<StudioTemplate | null>(null);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return templates.filter((template) => {
      const matches =
        category === "all" ||
        category === template.category ||
        (category === "film" && template.tags.includes("film"));
      return (
        matches &&
        (!term ||
          [template.name, template.description, ...template.tags].some((s) =>
            s.toLowerCase().includes(term),
          ))
      );
    });
  }, [category, query, templates]);

  return (
    <div className="template-library">
      <header>
        <h1>Choose your layout.</h1>
        <p>Preview a layout with sample photos, then use it in the studio.</p>
      </header>
      <div className="mb-5 flex flex-wrap gap-3">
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
        className="mb-6 flex flex-wrap gap-2"
        aria-label="Template categories"
        role="group"
      >
        {categories.map(({ value, label }) => (
          <Button
            key={value}
            variant={category === value ? "default" : "ghost"}
            className="h-11"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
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
                  {template.photoCount === 1 ? "photo" : "photos"} ·{" "}
                  {template.sizeLabel}
                </p>
              </div>
              <ArrowUpRight aria-hidden="true" />
            </div>
          </button>
        ))}
      </div>
      {!results.length && (
        <p role="status" className="py-10 text-muted-foreground">
          No templates match. Try a different name or category.
        </p>
      )}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        {selected && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selected.name}</DialogTitle>
              <DialogDescription>{selected.description}</DialogDescription>
            </DialogHeader>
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
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
