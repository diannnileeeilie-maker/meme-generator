"use client";

import { FONT_FAMILIES, type CanvasSize, type TextLayer } from "@/lib/types";

type Props = {
  layer: TextLayer | null;
  hasImage: boolean;
  canvasSize: CanvasSize;
  onAdd: () => void;
  onDelete: () => void;
  onChange: (patch: Partial<TextLayer>) => void;
};

export default function Toolbar({
  layer,
  hasImage,
  canvasSize,
  onAdd,
  onDelete,
  onChange,
}: Props) {
  const disabled = !layer;

  return (
    <footer className="textToolbar glass">
      <div className="toolbarGroup">
        <button
          className="btn btnTool"
          type="button"
          onClick={onAdd}
          disabled={!hasImage}
          title="Add text"
        >
          + Text
        </button>
        <button
          className="btn btnTool"
          type="button"
          onClick={onDelete}
          disabled={disabled}
          title="Delete selected text"
        >
          Delete
        </button>
      </div>

      <div className="toolbarDivider" aria-hidden="true" />

      <div className="toolbarGroup toolbarGrow">
        <label className="toolbarField">
          <span className="toolbarLabel">Content</span>
          <input
            className="toolbarInput"
            type="text"
            placeholder="Select or add text"
            disabled={disabled}
            value={layer?.text ?? ""}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </label>
      </div>

      <div className="toolbarDivider" aria-hidden="true" />

      <div className="toolbarGroup">
        <label className="toolbarField">
          <span className="toolbarLabel">Font</span>
          <select
            className="toolbarInput toolbarSelect"
            disabled={disabled}
            value={layer?.fontFamily ?? FONT_FAMILIES[0].value}
            onChange={(e) => onChange({ fontFamily: e.target.value })}
          >
            {FONT_FAMILIES.map((font) => (
              <option key={font.value} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="toolbarGroup">
        <label className="toolbarField">
          <span className="toolbarLabel">Size</span>
          <div className="toolbarRange">
            <input
              className="range"
              type="range"
              min={16}
              max={120}
              disabled={disabled}
              value={layer?.fontSize ?? 48}
              onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            />
            <span className="rangeValue">
              <span>{layer?.fontSize ?? 48}</span>px
            </span>
          </div>
        </label>
      </div>

      <div className="toolbarGroup">
        <label className="toolbarField">
          <span className="toolbarLabel">Box width</span>
          <div className="toolbarRange">
            <input
              className="range"
              type="range"
              min={80}
              max={canvasSize.width}
              disabled={disabled}
              value={Math.round(layer?.width ?? 320)}
              onChange={(e) => onChange({ width: Number(e.target.value) })}
            />
            <span className="rangeValue">
              <span>{Math.round(layer?.width ?? 320)}</span>px
            </span>
          </div>
        </label>
      </div>

      <div className="toolbarGroup">
        <label className="toolbarField toolbarColor">
          <span className="toolbarLabel">Color</span>
          <input
            className="colorInput"
            type="color"
            disabled={disabled}
            value={layer?.color ?? "#ffffff"}
            onChange={(e) => onChange({ color: e.target.value })}
          />
        </label>
      </div>
    </footer>
  );
}
