import type { CanvasSize, TextLayer } from "@/lib/types";

export const MAX_CANVAS_DIM = 1200;
export const DEFAULT_CANVAS = 1080;

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureCtx(): CanvasRenderingContext2D {
  if (!measureCanvas) {
    measureCanvas = document.createElement("canvas");
  }
  const ctx = measureCanvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  return ctx;
}

export function fontString(fontSize: number, fontFamily: string): string {
  return `900 ${fontSize}px ${fontFamily}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function fitCanvasDimensions(
  imageWidth: number,
  imageHeight: number,
): CanvasSize {
  const scale = Math.min(1, MAX_CANVAS_DIM / Math.max(imageWidth, imageHeight));
  return {
    width: Math.round(imageWidth * scale) || DEFAULT_CANVAS,
    height: Math.round(imageHeight * scale) || DEFAULT_CANVAS,
  };
}

export type WrappedText = {
  lines: string[];
  lineHeight: number;
  height: number;
};

export function wrapText(
  text: string,
  width: number,
  fontSize: number,
  fontFamily: string,
  ctx: CanvasRenderingContext2D = getMeasureCtx(),
): WrappedText {
  const raw = (text || "").trim();
  const lineHeight = Math.round(fontSize * 1.1);
  if (!raw) return { lines: [], lineHeight, height: lineHeight };

  ctx.font = fontString(fontSize, fontFamily);
  const words = raw.split(/\s+/);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (ctx.measureText(line).width > width) {
      let chunk = "";
      for (const ch of word) {
        const cand = chunk + ch;
        if (ctx.measureText(cand).width <= width) {
          chunk = cand;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      line = chunk;
    }
  }
  if (line) lines.push(line);

  const height = Math.max(lineHeight, lines.length * lineHeight);
  return { lines, lineHeight, height };
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: TextLayer): void {
  const { lines, lineHeight } = wrapText(
    layer.text,
    layer.width,
    layer.fontSize,
    layer.fontFamily,
    ctx,
  );
  if (!lines.length) return;

  ctx.font = fontString(layer.fontSize, layer.fontFamily);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const strokeWidth = Math.max(2, Math.round(layer.fontSize / 10));
  const centerX = layer.x + layer.width / 2;

  for (let i = 0; i < lines.length; i += 1) {
    const y = layer.y + i * lineHeight;
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = layer.color;
    ctx.strokeText(lines[i], centerX, y);
    ctx.fillText(lines[i], centerX, y);
  }
}

export function drawComposite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  size: CanvasSize,
  layers: TextLayer[],
): void {
  ctx.clearRect(0, 0, size.width, size.height);
  if (image) {
    ctx.drawImage(image, 0, 0, size.width, size.height);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
  }
  const ordered = [...layers].sort((a, b) => a.order - b.order);
  for (const layer of ordered) drawLayer(ctx, layer);
}

/** Composite background + text layers onto an offscreen canvas and return a PNG blob. */
export function exportBlob(
  image: HTMLImageElement | null,
  size: CanvasSize,
  layers: TextLayer[],
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  drawComposite(ctx, image, size, layers);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to export image."));
    }, "image/png");
  });
}

/**
 * Composite background + text layers and return a size-capped JPEG data URL.
 * Used to persist the meme inline on the record (no external storage needed).
 */
export function exportDataUrl(
  image: HTMLImageElement | null,
  size: CanvasSize,
  layers: TextLayer[],
  maxDim = 800,
  quality = 0.82,
): string {
  const full = document.createElement("canvas");
  full.width = size.width;
  full.height = size.height;
  const fctx = full.getContext("2d");
  if (!fctx) throw new Error("Canvas 2D context unavailable.");
  drawComposite(fctx, image, size, layers);

  const scale = Math.min(1, maxDim / Math.max(size.width, size.height));
  const w = Math.max(1, Math.round(size.width * scale));
  const h = Math.max(1, Math.round(size.height * scale));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d");
  if (!octx) throw new Error("Canvas 2D context unavailable.");
  octx.drawImage(full, 0, 0, w, h);
  return out.toDataURL("image/jpeg", quality);
}

/** Load an image element from any src (data URL, blob URL, or same-origin path). */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the image."));
    image.src = src;
  });
}
