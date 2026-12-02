"use client";

import type { ReactNode, Ref } from "react";

export default function CameraWorkspace({
  panelRef,
  label,
  onDropPhotos,
  viewfinder,
  controls,
  modes,
  photos,
  children,
}: {
  panelRef: Ref<HTMLElement>;
  label: string;
  onDropPhotos: (files: File[]) => void;
  viewfinder: ReactNode;
  controls: ReactNode;
  modes?: ReactNode;
  photos: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="capture-workspace">
      <section
        className="capture-panel"
        ref={panelRef}
        aria-label={label}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files"))
            event.preventDefault();
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          onDropPhotos(Array.from(event.dataTransfer.files));
        }}
      >
        {viewfinder}
        <div className="capture-dock">
          {controls}
          {modes}
        </div>
        {photos}
        {children}
      </section>
    </div>
  );
}
