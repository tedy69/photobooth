"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";

export default function StudioHeader({
  phase,
  title,
  description,
  galleryCount,
  onStudio,
  onGallery,
  children,
}: {
  phase: "capture" | "edit" | "gallery";
  title: string;
  description?: string;
  galleryCount: number;
  onStudio: () => void;
  onGallery: () => void;
  children: ReactNode;
}) {
  const { copy, t } = useLanguage();
  return (
    <div className="studio-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="session-nav">
        {phase === "gallery" && (
          <Button variant="ghost" className="h-11" onClick={onStudio}>
            {copy.studio}
          </Button>
        )}
        <Button
          variant="ghost"
          className="h-11"
          aria-pressed={phase === "gallery"}
          onClick={onGallery}
        >
          {t.gallery} <span>{galleryCount}</span>
        </Button>
        {children}
      </div>
    </div>
  );
}
