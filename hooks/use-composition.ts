"use client";
import { useEffect, useRef, useState } from "react";
import { Canvas } from "fabric";
import {
  renderStudioDocument,
  type StudioFabricObject,
} from "@/engine/rendering/fabric-renderer";
import { resolveTemplateGeometry } from "@/engine/composition/document";
import { getStudioTemplate } from "@/engine/composition/templates";
import type {
  StudioDocument,
  StudioLayer,
  StudioTemplate,
} from "@/types/studio";

export function useComposition(
  doc: StudioDocument,
  onLayersChange: (
    layers: StudioLayer[],
    snapshotBefore?: StudioDocument,
  ) => void,
  selectedId: string | null,
  onSelect: (id: string | null) => void,
  customTemplates: StudioTemplate[] = [],
  zoom = 1,
) {
  const elementRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<Canvas | null>(null);
  const renderingRef = useRef(false);
  const latest = useRef({
    doc,
    onLayersChange,
    onSelect,
    customTemplates,
    zoom,
  });
  const resizeRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    latest.current = { doc, onLayersChange, onSelect, customTemplates, zoom };
  });
  useEffect(() => {
    resizeRef.current?.();
  }, [zoom]);

  useEffect(() => {
    if (!elementRef.current || !containerRef.current) return;
    const canvas = new Canvas(elementRef.current, {
      preserveObjectStacking: true,
      selection: false,
      enableRetinaScaling: false,
      enablePointerEvents: true,
    });
    canvasRef.current = canvas;

    const changed = ({ target }: { target?: StudioFabricObject }) => {
      const layerId = target?.studioLayerId;
      if (!layerId) return;
      const {
        doc: current,
        onLayersChange: update,
        customTemplates: custom,
      } = latest.current;
      const template = getStudioTemplate(current.templateId, custom);
      const geometry = resolveTemplateGeometry(
        template,
        current.settings.frame.marginScale,
        current.settings.frame.gapScale,
      );

      let nextX = Math.max(0, Math.min(geometry.width, target.left ?? 0));
      let nextY = Math.max(0, Math.min(geometry.height, target.top ?? 0));
      if (current.settings.snapToGrid && current.settings.gridSize > 1) {
        const g = current.settings.gridSize;
        nextX = Math.round(nextX / g) * g;
        nextY = Math.round(nextY / g) * g;
      }
      // Center snap within 10px
      if (Math.abs(nextX - geometry.width / 2) < 10) {
        nextX = geometry.width / 2;
      }

      const nextRotation = (((target.angle ?? 0) % 360) + 360) % 360;

      update(
        current.layers.map((layer) => {
          if (layer.id !== layerId) return layer;
          if (layer.type === "sticker") {
            return {
              ...layer,
              x: nextX,
              y: nextY,
              rotation: nextRotation,
              size: Math.max(
                30,
                Math.min(geometry.width, target.getScaledWidth()),
              ),
            };
          }
          if (layer.type === "text") {
            const scaleFactor = Math.max(
              0.2,
              ((target.scaleX ?? 1) + (target.scaleY ?? 1)) / 2,
            );
            return {
              ...layer,
              x: nextX,
              y: nextY,
              rotation: nextRotation,
              fontSize: Math.max(
                10,
                Math.min(320, Math.round(layer.fontSize * scaleFactor)),
              ),
            };
          }
          return {
            ...layer,
            x: nextX,
            y: nextY,
            rotation: nextRotation,
          };
        }),
      );
    };

    const select = () => {
      if (renderingRef.current) return;
      const active = canvas.getActiveObject() as StudioFabricObject | undefined;
      latest.current.onSelect(active?.studioLayerId ?? null);
    };

    canvas.on("object:modified", changed);
    canvas.on("selection:created", select);
    canvas.on("selection:updated", select);
    canvas.on("selection:cleared", select);
    canvas.on("mouse:down", ({ target }) => {
      if (!target) select();
    });

    const resize = () => {
      const {
        doc: current,
        customTemplates: custom,
        zoom: previewZoom,
      } = latest.current;
      const template = getStudioTemplate(current.templateId, custom);
      const geometry = resolveTemplateGeometry(
        template,
        current.settings.frame.marginScale,
        current.settings.frame.gapScale,
      );
      const available = containerRef.current?.clientWidth ?? 280;
      const displayHeight = Math.min(
        580,
        Math.max(180, (containerRef.current?.clientHeight ?? 580) - 70),
      );
      const width =
        Math.min(
          available - 32,
          geometry.width,
          (displayHeight * geometry.width) / geometry.height,
        ) * previewZoom;
      if (width <= 0) return;
      canvas.setDimensions(
        { width, height: (width * geometry.height) / geometry.width },
        { cssOnly: true },
      );
      canvas.calcOffset();
    };

    const observer = new ResizeObserver(resize);
    resizeRef.current = resize;
    observer.observe(containerRef.current);
    resize();

    return () => {
      observer.disconnect();
      resizeRef.current = null;
      canvas.off();
      canvasRef.current = null;
      void canvas.dispose();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    let active = true;
    setStatus("loading");
    renderingRef.current = true;

    void renderStudioDocument(canvas, doc, {
      signal: controller.signal,
      interactive: true,
      customTemplates,
    })
      .then(() => {
        if (!active) return;
        resizeRef.current?.();
        renderingRef.current = false;
        setStatus("ready");
      })
      .catch(() => {
        if (active) {
          renderingRef.current = false;
          setStatus("error");
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [doc, revision, customTemplates]);

  useEffect(() => {
    if (status !== "ready" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const object = canvas
      .getObjects()
      .find(
        (item) => (item as StudioFabricObject).studioLayerId === selectedId,
      );
    if (object) canvas.setActiveObject(object);
    else canvas.discardActiveObject();
    canvas.requestRenderAll();
  }, [selectedId, status]);

  return [
    elementRef,
    containerRef,
    { status, retry: () => setRevision((value) => value + 1) },
  ] as const;
}
