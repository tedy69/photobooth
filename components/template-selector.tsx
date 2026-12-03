"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import StripPreview from "@/components/strip-preview";
import { toLegacyTemplate } from "@/lib/templates";
import { useLanguage } from "@/hooks/use-language";
import {
  ALL_STUDIO_TEMPLATES,
  buildCustomStudioTemplate,
} from "@/engine/composition/templates";
import type { StudioTemplate, TemplateCategory } from "@/types/studio";
import { builderCopy, catalogCopy, templateDescription, templateName } from "@/lib/translations/catalog";
import { photoCountLabel } from "@/lib/translations/public";

export interface Template {
  id: string;
  name: string;
  size: string;
  aspectRatio: number;
  orientation: "portrait" | "landscape";
  photoCount: number;
  layout: "vertical" | "grid" | "single";
  hasBorders?: boolean;
  flattened?: boolean;
}

const CORE_IDS = new Set(["4x1", "3x1", "2x3", "2x2", "1x1"]);

export function LayoutMiniature({
  template,
  studioTemplate,
}: {
  template: Template;
  studioTemplate?: StudioTemplate;
}) {
  const geometry = studioTemplate?.geometry;
  return (
    <span
      className={`layout-miniature ${template.layout}${geometry ? " geometry-miniature" : ""}`}
      style={{ aspectRatio: template.aspectRatio }}
      aria-hidden="true"
    >
      {geometry
        ? geometry.slots.map((slot) => (
            <span
              key={slot.id}
              style={{
                left: `${(slot.x / geometry.width) * 100}%`,
                top: `${(slot.y / geometry.height) * 100}%`,
                width: `${(slot.width / geometry.width) * 100}%`,
                height: `${(slot.height / geometry.height) * 100}%`,
                transform: slot.rotation
                  ? `rotate(${slot.rotation}deg)`
                  : undefined,
              }}
            />
          ))
        : Array.from({ length: template.photoCount }, (_, i) => (
            <span key={i} />
          ))}
    </span>
  );
}

const CATEGORIES: Array<{
  id: "core" | "all" | TemplateCategory;
  label: string;
}> = [
  { id: "core", label: "Quick" },
  { id: "all", label: "All" },
  { id: "classic", label: "Classic" },
  { id: "korean", label: "Korean" },
  { id: "polaroid", label: "Polaroid" },
  { id: "grid", label: "Grid" },
  { id: "social", label: "Social" },
  { id: "editorial", label: "Editorial" },
  { id: "events", label: "Events" },
  { id: "utility", label: "Utility" },
  { id: "custom", label: "Custom" },
];

export default function TemplateSelector({
  templates,
  selectedTemplate,
  onSelectTemplate,
  disabled = false,
  customTemplates = [],
  showBuilder,
  setShowBuilder,
  onSaveCustomTemplate,
}: {
  templates: Template[];
  selectedTemplate: string;
  onSelectTemplate: (id: string) => void;
  disabled?: boolean;
  customTemplates?: StudioTemplate[];
  showBuilder: boolean;
  setShowBuilder: (open: boolean) => void;
  onSaveCustomTemplate?: (template: StudioTemplate) => Promise<void>;
}) {
  const { copy, language } = useLanguage();
  const labels = catalogCopy[language];
  const builder = builderCopy[language];
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const [category, setCategory] = useState<"core" | "all" | TemplateCategory>(
    "core",
  );
  const [search, setSearch] = useState("");
  const [builderError, setBuilderError] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Custom builder state
  const [customName, setCustomName] = useState(builder.customName);
  const [customWidth, setCustomWidth] = useState(1200);
  const [customHeight, setCustomHeight] = useState(1800);
  const [customCols, setCustomCols] = useState(2);
  const [customRows, setCustomRows] = useState(2);
  const [customCount, setCustomCount] = useState(4);
  const [customRadius, setCustomRadius] = useState(8);
  const [margin, setMargin] = useState(4.5);
  const [gap, setGap] = useState(2.5);
  const builderOptions = {
    name: customName,
    width: customWidth,
    height: customHeight,
    columns: customCols,
    rows: customRows,
    photoCount: customCount,
    borderRadius: customRadius,
    marginRatio: margin / 100,
    gapRatio: gap / 100,
  };
  const builderPreview = showBuilder
    ? buildCustomStudioTemplate({ ...builderOptions, id: "preview" })
    : null;

  const allStudio = useMemo(
    () => [...ALL_STUDIO_TEMPLATES, ...customTemplates],
    [customTemplates],
  );

  // Ensure selected non-core template stays visible or switches tab gracefully
  const visibleTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return allStudio.filter(
        (item) =>
          templateName(item, language).toLocaleLowerCase(language).includes(q) ||
          templateDescription(item, language).toLocaleLowerCase(language).includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.tags.some((tag) => tag.toLowerCase().includes(q)),
      );
    }
    if (category === "core") {
      const core = allStudio.filter((item) => CORE_IDS.has(item.id));
      const selectedExtended = allStudio.find(
        (item) => item.id === selectedTemplate && !CORE_IDS.has(item.id),
      );
      return selectedExtended ? [selectedExtended, ...core] : core;
    }
    if (category === "all") return allStudio;
    return allStudio.filter((item) => item.category === category);
  }, [allStudio, category, search, selectedTemplate, language]);

  const coreIndexMap = new Map(templates.map((item, idx) => [item.id, idx]));

  const createCustom = async () => {
    if (!onSaveCustomTemplate || savingTemplate) return;
    if (
      ![customWidth, customHeight].every(
        (value) => value >= 300 && value <= 3600,
      ) ||
      customCols < 1 ||
      customCols > 6 ||
      customRows < 1 ||
      customRows > 8 ||
      customCount < 1 ||
      customCount > Math.min(16, customCols * customRows)
    ) {
      setBuilderError(builder.invalid);
      return;
    }
    const built = buildCustomStudioTemplate(builderOptions);
    setSavingTemplate(true);
    setBuilderError("");
    try {
      await onSaveCustomTemplate(built);
      onSelectTemplate(built.id);
      setCategory("custom");
      setShowBuilder(false);
    } catch {
      setBuilderError(builder.failed);
    } finally {
      setSavingTemplate(false);
    }
  };

  return (
    <div className="template-browser">
      <div className="template-filter-bar">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={labels.search}
          aria-label={labels.search}
          className="template-search-input"
        />
        <div
          className="template-categories"
          role="group"
          aria-label={labels.categories}
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={category === cat.id && !search}
              className={`category-pill ${category === cat.id && !search ? "active" : ""}`}
              onClick={() => {
                setSearch("");
                setCategory(cat.id);
              }}
            >
              {language === "en" ? cat.label : labels[cat.id]}
            </button>
          ))}
        </div>
      </div>

      <div className="layout-options">
        {visibleTemplates.map((studio) => {
          const coreIdx = coreIndexMap.get(studio.id);
          const displayName =
            coreIdx !== undefined ? copy.layoutNames[coreIdx] : templateName(studio, language);
          const legacyEquivalent: Template = {
            id: studio.id,
            name: studio.name,
            size: studio.sizeLabel,
            aspectRatio: studio.aspectRatio,
            orientation:
              studio.orientation === "landscape" ? "landscape" : "portrait",
            photoCount: studio.photoCount,
            layout:
              studio.layoutType === "vertical"
                ? "vertical"
                : studio.layoutType === "single"
                  ? "single"
                  : "grid",
          };
          return (
            <button
              key={studio.id}
              type="button"
              className="layout-option"
              aria-pressed={selectedTemplate === studio.id}
              disabled={disabled}
              onClick={() => onSelectTemplate(studio.id)}
              title={templateDescription(studio, language)}
            >
              <LayoutMiniature
                template={legacyEquivalent}
                studioTemplate={studio}
              />
              <span>
                <strong>{displayName}</strong>
                <small>
                  {studio.photoCount}{" "}
                  {photoCountLabel(language, studio.photoCount)} ·{" "}
                  {studio.sizeLabel}
                </small>
              </span>
              {selectedTemplate === studio.id && (
                <span className="selected-mark" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      {visibleTemplates.length === 0 && (
        <p className="quiet-note" role="status">
          {labels.emptySearch}
        </p>
      )}

      {onSaveCustomTemplate && (
        <div className="template-builder-toggle" id="custom-template">
          <button
            type="button"
            className="text-button"
            disabled={disabled}
            aria-expanded={showBuilder}
            onClick={() => setShowBuilder(!showBuilder)}
          >
            {showBuilder ? builder.close : `+ ${builder.open}`}
          </button>
          {showBuilder && (
            <div className="custom-template-builder template-builder-redesign">
              {builderPreview && (
                <div className="builder-proof" aria-label={labels.preview}>
                  <StripPreview
                    template={toLegacyTemplate(builderPreview)}
                    studioTemplate={builderPreview}
                    photos={[]}
                    caption={labels.preview}
                  />
                </div>
              )}
              <label>
                {builder.name}
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  maxLength={60}
                />
              </label>
              <div className="builder-row">
                <label>
                  {builder.width} (px)
                  <Input
                    type="number"
                    min={300}
                    max={3600}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                  />
                </label>
                <label>
                  {builder.height} (px)
                  <Input
                    type="number"
                    min={300}
                    max={3600}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="builder-row">
                <label>
                  {builder.columns}
                  <Input
                    type="number"
                    min={1}
                    max={6}
                    value={customCols}
                    onChange={(e) => setCustomCols(Number(e.target.value))}
                  />
                </label>
                <label>
                  {builder.rows}
                  <Input
                    type="number"
                    min={1}
                    max={8}
                    value={customRows}
                    onChange={(e) => setCustomRows(Number(e.target.value))}
                  />
                </label>
                <label>
                  {builder.photos}
                  <Input
                    type="number"
                    min={1}
                    max={Math.min(16, customCols * customRows)}
                    value={customCount}
                    onChange={(e) => setCustomCount(Number(e.target.value))}
                  />
                </label>
              </div>
              <label>
                {builder.radius} ({format.format(customRadius)}px)
                <Slider
                  aria-label={builder.radius}
                  min={0}
                  max={48}
                  value={[customRadius]}
                  onValueChange={([value]) => setCustomRadius(value)}
                />
              </label>
              <label>
                {builder.margin} ({format.format(margin)}%)
                <Slider
                  aria-label={builder.margin}
                  min={0}
                  max={9}
                  step={0.5}
                  value={[margin]}
                  onValueChange={([value]) => setMargin(value)}
                />
              </label>
              <label>
                {builder.gap} ({format.format(gap)}%)
                <Slider
                  aria-label={builder.gap}
                  min={0}
                  max={6}
                  step={0.5}
                  value={[gap]}
                  onValueChange={([value]) => setGap(value)}
                />
              </label>
              {builderError && <p role="alert">{builderError}</p>}
              <Button
                className="h-11"
                type="button"
                disabled={savingTemplate || disabled}
                onClick={() => void createCustom()}
              >
                {builder.apply}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
