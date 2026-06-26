"use client";

import { useRef } from "react";
import { clamp, wrapText } from "@/lib/canvas";
import type { CanvasSize, TextLayer } from "@/lib/types";

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
type Handle = (typeof HANDLES)[number];

type Interaction = {
  type: "move" | "resize";
  handle: Handle | null;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
  originWidth: number;
  originFontSize: number;
};

type Props = {
  layer: TextLayer;
  scale: number;
  selected: boolean;
  canvasSize: CanvasSize;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<TextLayer>) => void;
};

function strokeShadow(fontSize: number): string {
  const s = Math.max(1, Math.round(fontSize * 0.08));
  return [
    `${-s}px ${-s}px 0 #000`,
    `${s}px ${-s}px 0 #000`,
    `${-s}px ${s}px 0 #000`,
    `${s}px ${s}px 0 #000`,
    `0 ${-s}px 0 #000`,
    `0 ${s}px 0 #000`,
    `${-s}px 0 0 #000`,
    `${s}px 0 0 #000`,
  ].join(", ");
}

export default function TextLayerBox({
  layer,
  scale,
  selected,
  canvasSize,
  onSelect,
  onChange,
}: Props) {
  const interaction = useRef<Interaction | null>(null);

  const { lines, height } = wrapText(
    layer.text,
    layer.width,
    layer.fontSize,
    layer.fontFamily,
  );

  const begin = (
    e: React.PointerEvent,
    type: "move" | "resize",
    handle: Handle | null,
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(layer.id);
    interaction.current = {
      type,
      handle,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: layer.x,
      originY: layer.y,
      originWidth: layer.width,
      originFontSize: layer.fontSize,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const it = interaction.current;
    if (!it || it.pointerId !== e.pointerId) return;
    const dx = (e.clientX - it.startClientX) / scale;
    const dy = (e.clientY - it.startClientY) / scale;

    if (it.type === "move") {
      onChange(layer.id, {
        x: clamp(it.originX + dx, 0, canvasSize.width - layer.width),
        y: clamp(it.originY + dy, 0, canvasSize.height - 20),
      });
      return;
    }
    onChange(layer.id, resizePatch(it, dx, dy, canvasSize));
  };

  const end = (e: React.PointerEvent) => {
    const it = interaction.current;
    if (!it || it.pointerId !== e.pointerId) return;
    interaction.current = null;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  return (
    <div
      className={`textBox${selected ? " selected" : ""}`}
      style={{
        left: `${layer.x * scale}px`,
        top: `${layer.y * scale}px`,
        width: `${layer.width * scale}px`,
        minHeight: `${height * scale}px`,
      }}
    >
      <div
        className="textBoxBody"
        onPointerDown={(e) => begin(e, "move", null)}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        style={{ cursor: "grab" }}
      >
        <div
          className="textBoxContent"
          style={{
            fontFamily: layer.fontFamily,
            fontSize: `${layer.fontSize * scale}px`,
            color: layer.color,
            textShadow: strokeShadow(layer.fontSize * scale),
          }}
        >
          {lines.length ? lines.join("\n") : " "}
        </div>
      </div>

      {selected ? (
        <div className="selectionUi">
          <div className="selectionFrame" />
          {HANDLES.map((handle) => (
            <span
              key={handle}
              className={`handle handle-${handle}`}
              onPointerDown={(e) => begin(e, "resize", handle)}
              onPointerMove={onPointerMove}
              onPointerUp={end}
              onPointerCancel={end}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function resizePatch(
  it: Interaction,
  dx: number,
  dy: number,
  size: CanvasSize,
): Partial<TextLayer> {
  const handle = it.handle as Handle;
  const minWidth = 80;
  const minFont = 12;

  if (handle === "e") {
    return {
      width: clamp(it.originWidth + dx, minWidth, size.width - it.originX),
    };
  }

  if (handle === "w") {
    const right = it.originX + it.originWidth;
    const x = clamp(it.originX + dx, 0, right - minWidth);
    return { x, width: clamp(right - x, minWidth, size.width - x) };
  }

  if (handle === "s") {
    return {
      fontSize: clamp(Math.round(it.originFontSize + dy * 0.6), minFont, 200),
    };
  }

  if (handle === "n") {
    const newSize = clamp(
      Math.round(it.originFontSize - dy * 0.6),
      minFont,
      200,
    );
    return { fontSize: newSize };
  }

  // Corner handles scale width + font together.
  const isEast = handle.includes("e");
  const isWest = handle.includes("w");
  const isSouth = handle.includes("s");
  const isNorth = handle.includes("n");

  let scaleX = 1;
  let scaleY = 1;
  if (isEast) scaleX = (it.originWidth + dx) / it.originWidth;
  if (isWest) scaleX = (it.originWidth - dx) / it.originWidth;
  if (isSouth) scaleY = 1 + dy / Math.max(it.originFontSize * 2, 40);
  if (isNorth) scaleY = 1 - dy / Math.max(it.originFontSize * 2, 40);

  const uniform = clamp((scaleX + scaleY) / 2, 0.2, 4);
  const width = clamp(it.originWidth * uniform, minWidth, size.width);
  const fontSize = clamp(Math.round(it.originFontSize * uniform), minFont, 200);

  const patch: Partial<TextLayer> = { width, fontSize };
  if (isWest) {
    patch.x = clamp(
      it.originX + (it.originWidth - width),
      0,
      size.width - width,
    );
  }
  return patch;
}
