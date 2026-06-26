"use client";

import { useReducer } from "react";
import {
  clamp,
  DEFAULT_CANVAS,
  fitCanvasDimensions,
} from "@/lib/canvas";
import { DEFAULT_FONT_FAMILY, type CanvasSize, type TextLayer } from "@/lib/types";

export type EditorState = {
  backgroundSrc: string | null;
  selectedTemplateId: string | null;
  canvasSize: CanvasSize;
  layers: TextLayer[];
  selectedId: string | null;
  nextId: number;
  nextOrder: number;
};

export type EditorAction =
  | { type: "setBackground"; src: string; templateId: string | null }
  | { type: "setSize"; size: CanvasSize }
  | { type: "addLayer" }
  | { type: "selectLayer"; id: string | null }
  | { type: "updateLayer"; id: string; patch: Partial<TextLayer> }
  | { type: "deleteSelected" }
  | { type: "loadLayers"; layers: Omit<TextLayer, "id">[] };

const initialState: EditorState = {
  backgroundSrc: null,
  selectedTemplateId: null,
  canvasSize: { width: DEFAULT_CANVAS, height: DEFAULT_CANVAS },
  layers: [],
  selectedId: null,
  nextId: 1,
  nextOrder: 1,
};

function createLayer(
  state: EditorState,
  id: string,
  order: number,
  overrides: Partial<TextLayer> = {},
): TextLayer {
  const width = overrides.width ?? 320;
  const fontSize = overrides.fontSize ?? 48;
  return {
    id,
    text: overrides.text ?? "Your text",
    x: overrides.x ?? (state.canvasSize.width - width) / 2,
    y: overrides.y ?? state.canvasSize.height * 0.12,
    width,
    fontSize,
    color: overrides.color ?? "#ffffff",
    fontFamily: overrides.fontFamily ?? DEFAULT_FONT_FAMILY,
    order: overrides.order ?? order,
  };
}

function clampLayer(layer: TextLayer, size: CanvasSize): TextLayer {
  const width = clamp(layer.width, 80, size.width);
  const fontSize = clamp(layer.fontSize, 12, 200);
  return {
    ...layer,
    width,
    fontSize,
    x: clamp(layer.x, 0, Math.max(0, size.width - width)),
    y: clamp(layer.y, 0, Math.max(0, size.height - 20)),
  };
}

function reducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "setBackground":
      return {
        ...state,
        backgroundSrc: action.src,
        selectedTemplateId: action.templateId,
      };

    case "setSize": {
      const size = action.size;
      return {
        ...state,
        canvasSize: size,
        layers: state.layers.map((l) => clampLayer(l, size)),
      };
    }

    case "addLayer": {
      const id = `text-${state.nextId}`;
      const layer = createLayer(state, id, state.nextOrder);
      return {
        ...state,
        layers: [...state.layers, layer],
        selectedId: id,
        nextId: state.nextId + 1,
        nextOrder: state.nextOrder + 1,
      };
    }

    case "selectLayer":
      return { ...state, selectedId: action.id };

    case "updateLayer":
      return {
        ...state,
        layers: state.layers.map((l) =>
          l.id === action.id
            ? clampLayer({ ...l, ...action.patch }, state.canvasSize)
            : l,
        ),
      };

    case "deleteSelected":
      if (!state.selectedId) return state;
      return {
        ...state,
        layers: state.layers.filter((l) => l.id !== state.selectedId),
        selectedId: null,
      };

    case "loadLayers": {
      let nextId = state.nextId;
      let nextOrder = state.nextOrder;
      const layers = action.layers.map((raw) => {
        const id = `text-${nextId++}`;
        const order = raw.order ?? nextOrder++;
        return clampLayer(createLayer(state, id, order, raw), state.canvasSize);
      });
      return { ...state, layers, selectedId: null, nextId, nextOrder };
    }

    default:
      return state;
  }
}

export function useMemeEditor() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const actions = {
    setBackground: (src: string, templateId: string | null) =>
      dispatch({ type: "setBackground", src, templateId }),
    setSize: (size: CanvasSize) => dispatch({ type: "setSize", size }),
    addLayer: () => dispatch({ type: "addLayer" }),
    selectLayer: (id: string | null) => dispatch({ type: "selectLayer", id }),
    updateLayer: (id: string, patch: Partial<TextLayer>) =>
      dispatch({ type: "updateLayer", id, patch }),
    deleteSelected: () => dispatch({ type: "deleteSelected" }),
    loadLayers: (layers: Omit<TextLayer, "id">[]) =>
      dispatch({ type: "loadLayers", layers }),
  };

  const selectedLayer =
    state.layers.find((l) => l.id === state.selectedId) ?? null;

  return { state, actions, selectedLayer, fitCanvasDimensions };
}
