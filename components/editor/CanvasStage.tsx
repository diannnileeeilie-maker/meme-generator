"use client";

import { useEffect, useRef, useState } from "react";
import { drawComposite } from "@/lib/canvas";
import type { CanvasSize, TextLayer } from "@/lib/types";
import TextLayerBox from "./TextLayerBox";

type Props = {
  image: HTMLImageElement | null;
  size: CanvasSize;
  layers: TextLayer[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClearSelection: () => void;
  onChangeLayer: (id: string, patch: Partial<TextLayer>) => void;
  onApplyTemplate: (src: string, id: string | null) => void;
  onApplyFile: (file: File) => void;
};

export default function CanvasStage({
  image,
  size,
  layers,
  selectedId,
  onSelect,
  onClearSelection,
  onChangeLayer,
  onApplyTemplate,
  onApplyFile,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(1);
  const [dragOver, setDragOver] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  // Draw the background preview (no text) to the canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawComposite(ctx, image, size, []);
  }, [image, size]);

  // Track the displayed canvas size to map intrinsic <-> screen coordinates.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0) setScale(rect.width / size.width);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [size, fullscreen]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const templateSrc = e.dataTransfer.getData("text/template-src");
    const templateId = e.dataTransfer.getData("text/template-id");
    if (templateSrc) {
      onApplyTemplate(templateSrc, templateId || null);
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) onApplyFile(file);
  };

  const openFullscreen = () => {
    if (!image) return;
    onClearSelection();
    setFullscreen(true);
  };

  return (
    <main
      className={`canvasStage${dragOver ? " dragOver" : ""}${fullscreen ? " isFullscreen" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragOver(false);
        }
      }}
      onDrop={handleDrop}
    >
      {fullscreen ? (
        <button
          type="button"
          className="canvasFullscreenClose"
          aria-label="Exit fullscreen"
          onClick={() => setFullscreen(false)}
        >
          ×
        </button>
      ) : null}

      <div
        className="canvasViewport"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) onClearSelection();
        }}
      >
        <canvas
          ref={canvasRef}
          width={size.width}
          height={size.height}
          className={image ? "canvasTappable" : undefined}
          aria-label="Editing canvas"
          onPointerDown={onClearSelection}
          onClick={openFullscreen}
        />
        <div className="textOverlay">
          {layers.map((layer) => (
            <TextLayerBox
              key={layer.id}
              layer={layer}
              scale={scale}
              selected={layer.id === selectedId}
              canvasSize={size}
              onSelect={onSelect}
              onChange={onChangeLayer}
            />
          ))}
        </div>
      </div>

      {!image ? (
        <div className="dropHint">
          <p className="dropHintTitle">Drop an image here</p>
          <p className="dropHintSub">
            Drag a template from the sidebar or upload your own
          </p>
        </div>
      ) : null}
    </main>
  );
}
