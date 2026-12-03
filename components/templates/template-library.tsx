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
import { useLanguage } from "@/hooks/use-language";
import { photoCountLabel } from "@/lib/translations/public";
import { catalogCopy, templateDescription, templateName } from "@/lib/translations/catalog";

const categories = [
  "featured", "all", "korean", "classic", "film", "polaroid", "cute", "grid", "social", "events", "custom",
] as const satisfies readonly (TemplateCategory | "all" | "featured" | "film" | "cute")[];

export default function TemplateLibrary({
  templates,
}: {
  templates: StudioTemplate[];
}) {
  const { language } = useLanguage();
  const copy = catalogCopy[language];
  const format = new Intl.NumberFormat(language);
  const [category, setCategory] = useState<(typeof categories)[number]>("featured");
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
    const term = query.trim().toLocaleLowerCase(language);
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
          [templateName(template, language), templateDescription(template, language), template.name, ...template.tags].some((s) =>
            s.toLocaleLowerCase(language).includes(term),
          ))
      );
    });
  }, [category, query, templates, customTemplates, language]);

  return (
    <div className="template-library">
      <header>
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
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
            placeholder={copy.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={copy.search}
          />
        </label>
        <Button asChild variant="outline" className="h-11">
          <Link href="/studio?builder=1#custom-template" prefetch={false}>
            <Plus aria-hidden="true" /> {copy.create}
          </Link>
        </Button>
      </div>
      <div
        className="template-categories"
        aria-label={copy.categories}
        role="group"
      >
        {categories.map((value) => (
          <Button
            key={value}
            variant={category === value ? "secondary" : "ghost"}
            className="h-11"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
          >
            {copy[value]}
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
                <h2>{templateName(template, language)}</h2>
                <p>{photoCountLabel(language, template.photoCount)}</p>
              </div>
              <ArrowUpRight aria-hidden="true" />
            </div>
          </button>
        ))}
      </div>
      {!results.length && (
        <p role="status" className="py-10 text-muted-foreground">
          {category === "custom" && !query
            ? copy.emptyCustom
            : copy.emptySearch}
        </p>
      )}
      <AdaptiveDialog
        title={selected ? templateName(selected, language) : copy.preview}
        description={selected ? templateDescription(selected, language) : copy.previewInfo}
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
              {photoCountLabel(language, selected.photoCount)} · {format.format(selected.geometry.width)} ×{" "}
              {format.format(selected.geometry.height)} px · {selected.sizeLabel}
            </p>
            <Button asChild className="h-11">
              <Link href={`/studio?template=${selected.id}`} prefetch={false}>
                {copy.use} <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </AdaptiveDialog>
    </div>
  );
}
