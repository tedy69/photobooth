"use client";

import { useState, type ReactNode } from "react";
import {
  Brush,
  LayoutTemplate,
  SlidersHorizontal,
  WandSparkles,
  Image,
  Layers,
  PanelTopClose,
  Shapes,
  Sparkles,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { AdaptiveDialog } from "@/components/shared/adaptive-dialog";
import { useMediaQuery } from "@/hooks/use-media-query";

export type EditorTool =
  | "layout"
  | "filters"
  | "background"
  | "frame"
  | "photos"
  | "text"
  | "stickers"
  | "draw"
  | "layers";
const tools: Array<{
  id: EditorTool;
  label: string;
  icon: LucideIcon;
  accessibleLabel?: string;
}> = [
  { id: "layout", label: "Layout", icon: LayoutTemplate },
  { id: "filters", label: "Filters", icon: WandSparkles },
  {
    id: "photos",
    label: "Adjust",
    accessibleLabel: "Adjustments",
    icon: SlidersHorizontal,
  },
  { id: "text", label: "Text", icon: Type },
  { id: "stickers", label: "Stickers", icon: Sparkles },
  { id: "background", label: "Background", icon: Image },
  { id: "frame", label: "Frame", icon: Shapes },
  { id: "draw", label: "Draw", icon: Brush },
  { id: "layers", label: "Layers", icon: Layers },
];

export default function EditorWorkspace({
  tool,
  setTool,
  inspector,
  canvas,
  inspectorOpen,
  setInspectorOpen,
}: {
  tool: EditorTool;
  setTool: (tool: EditorTool) => void;
  inspector: ReactNode;
  canvas: ReactNode;
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
}) {
  const mobile = useMediaQuery("(max-width: 767px)");
  const [inspectorVisible, setInspectorVisible] = useState(false);
  const showPanel = !mobile && inspectorVisible;
  const rail = (
    <TooltipProvider delayDuration={250}>
      <div className="editor-tool-rail" role="group" aria-label="Editor tools">
        {tools.map(({ id, label, icon: Icon, accessibleLabel }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <Button
                variant={
                  id === tool && (inspectorOpen || showPanel)
                    ? "secondary"
                    : "ghost"
                }
                className="editor-tool h-12"
                aria-label={accessibleLabel ?? label}
                aria-pressed={id === tool && (inspectorOpen || showPanel)}
                onClick={() => {
                  setTool(id);
                  if (mobile) setInspectorOpen(true);
                  else setInspectorVisible(true);
                }}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
          </Tooltip>
        ))}
        {showPanel && (
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="Hide inspector"
            onClick={() => setInspectorVisible(false)}
          >
            <PanelTopClose aria-hidden="true" />
          </Button>
        )}
      </div>
    </TooltipProvider>
  );
  return (
    <div className="professional-editor-body" data-mobile={mobile}>
      <ResizablePanelGroup
        orientation="horizontal"
        className="studio-editor-panels"
        onLayoutChanged={(layout) => {
          if (!showPanel) return;
          try {
            localStorage.setItem(
              "photobooth.editor.panels",
              JSON.stringify(layout),
            );
          } catch {
            /* optional */
          }
        }}
        defaultLayout={readEditorLayout(showPanel)}
      >
        <ResizablePanel
          id="canvas"
          minSize="44%"
          defaultSize={showPanel ? "72%" : "100%"}
        >
          {canvas}
        </ResizablePanel>
        {showPanel && (
          <>
            <ResizableHandle
              withHandle
              className="editor-divider"
              aria-label="Resize editor inspector"
            />
            <ResizablePanel
              id="inspector"
              minSize={245}
              defaultSize="28%"
              maxSize="56%"
              className="editor-inspector-panel"
            >
              <div className="editor-inspector-scroll">{inspector}</div>
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      {rail}
      {mobile && (
        <AdaptiveDialog
          title={
            tools.find((item) => item.id === tool)?.label ?? "Editor tools"
          }
          description="Adjust the current composition."
          open={inspectorOpen}
          onOpenChange={setInspectorOpen}
        >
          {inspector}
        </AdaptiveDialog>
      )}
    </div>
  );
}

function readEditorLayout(showInspector: boolean) {
  if (!showInspector || typeof window === "undefined") return undefined;
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("photobooth.editor.panels") ?? "null",
    );
    if (
      value &&
      typeof value === "object" &&
      "canvas" in value &&
      "inspector" in value &&
      typeof value.canvas === "number" &&
      typeof value.inspector === "number" &&
      value.canvas > 20 &&
      value.inspector > 10 &&
      Math.abs(value.canvas + value.inspector - 100) < 0.01
    ) {
      return { canvas: value.canvas, inspector: value.inspector };
    }
  } catch {
    /* optional */
  }
}
