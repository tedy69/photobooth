"use client";

import { LayoutTemplate } from "lucide-react";
import { AdaptiveDialog } from "@/components/shared/adaptive-dialog";
import { Button } from "@/components/ui/button";
import TemplateSelector from "@/components/template-selector";
import { useLanguage } from "@/hooks/use-language";
import { templates } from "@/lib/templates";
import type { StudioTemplate } from "@/types/studio";

export default function LayoutPicker({
  open,
  setOpen,
  current,
  busy,
  customTemplates,
  showBuilder,
  setShowBuilder,
  onSelect,
  onSave,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  current: StudioTemplate;
  busy: boolean;
  customTemplates: StudioTemplate[];
  showBuilder: boolean;
  setShowBuilder: (open: boolean) => void;
  onSelect: (id: string) => void;
  onSave?: (template: StudioTemplate) => Promise<void>;
}) {
  const { t } = useLanguage();
  const label = t.chooseLayout.replace(":", "");
  return (
    <AdaptiveDialog
      title={label}
      description="Choose a strip, instant print, or collage for this session."
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          className="viewfinder-action h-11 rounded-full"
          aria-label={`${label}: ${current.name}`}
          disabled={busy}
        >
          <LayoutTemplate aria-hidden="true" />
          <span className="capture-layout-name">{current.name}</span>
        </Button>
      }
    >
      <div className="capture-layout-picker">
        <TemplateSelector
          templates={templates}
          selectedTemplate={current.id}
          onSelectTemplate={(id) => {
            setOpen(false);
            if (id !== current.id) onSelect(id);
          }}
          disabled={busy}
          customTemplates={customTemplates}
          showBuilder={showBuilder}
          setShowBuilder={setShowBuilder}
          onSaveCustomTemplate={onSave}
        />
      </div>
    </AdaptiveDialog>
  );
}
