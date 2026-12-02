"use client";

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { StudioLayer } from "@/types/studio";

function SortableLayer({
  layer,
  index,
  selected,
  children,
}: {
  layer: StudioLayer;
  index: number;
  selected: boolean;
  children: ReactNode;
}) {
  const { ref, handleRef } = useSortable({ id: layer.id, index });
  return (
    <li ref={ref} className={`layer-item ${selected ? "selected" : ""}`}>
      <Button
        ref={handleRef}
        className="layer-handle size-11"
        size="icon"
        variant="ghost"
        aria-label={`Reorder ${layer.name}`}
      >
        <GripVertical aria-hidden="true" />
      </Button>
      {children}
    </li>
  );
}

export default function SortableLayers({
  layers,
  selected,
  onMove,
  children,
}: {
  layers: StudioLayer[];
  selected: string | null;
  onMove: (id: string, delta: number) => void;
  children: (layer: StudioLayer) => ReactNode;
}) {
  return (
    <DragDropProvider
      onDragEnd={({ operation, canceled }) => {
        const source = operation.source;
        if (
          !canceled &&
          isSortable(source) &&
          source.initialIndex !== source.index
        )
          onMove(String(source.id), source.initialIndex - source.index);
      }}
    >
      <ul className="layer-list">
        {[...layers].reverse().map((layer, index) => (
          <SortableLayer
            key={layer.id}
            layer={layer}
            index={index}
            selected={selected === layer.id}
          >
            {children(layer)}
          </SortableLayer>
        ))}
      </ul>
    </DragDropProvider>
  );
}
