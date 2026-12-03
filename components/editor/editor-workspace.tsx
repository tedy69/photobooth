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
import { useLanguage } from "@/hooks/use-language";
import { editorToolsCopy } from "@/lib/translations/editor-tools";
import { workspaceCopy } from "@/lib/translations/workspace";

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
  icon: LucideIcon;
}> = [
  { id: "layout", icon: LayoutTemplate },
  { id: "filters", icon: WandSparkles },
  { id: "photos", icon: SlidersHorizontal },
  { id: "text", icon: Type },
  { id: "stickers", icon: Sparkles },
  { id: "background", icon: Image },
  { id: "frame", icon: Shapes },
  { id: "draw", icon: Brush },
  { id: "layers", icon: Layers },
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
  const { language, copy } = useLanguage();
  const labels = workspaceCopy[language];
  const toolLabel = (id: EditorTool) => {
    if (id === "background") return copy.backgrounds;
    if (id === "frame") return copy.frames;
    if (id === "photos") return labels.adjust;
    return labels[id];
  };
  const [inspectorVisible, setInspectorVisible] = useState(false);
  const showPanel = !mobile && inspectorVisible;
  const rail = (
    <TooltipProvider delayDuration={250}>
      <div className="editor-tool-rail" role="group" aria-label={labels.editorTools}>
        {tools.map(({ id, icon: Icon }) => {
          const label = toolLabel(id);
          return (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <Button
                variant={
                  id === tool && (inspectorOpen || showPanel)
                    ? "secondary"
                    : "ghost"
                }
                className="editor-tool h-12"
                aria-label={id === "photos" ? labels.adjustments : label}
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
          );
        })}
        {showPanel && (
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={labels.hideInspector}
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
              aria-label={labels.resizeInspector}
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
          title={toolLabel(tool)}
          description={editorToolsCopy[language].inspector}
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
