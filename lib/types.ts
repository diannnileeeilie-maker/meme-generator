import type { InstaQLEntity } from "@instantdb/react";
import type { AppSchema } from "@/instant.schema";

export const DEFAULT_FONT_FAMILY = 'Impact, "Arial Black", sans-serif';

export const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: "Impact", value: 'Impact, "Arial Black", sans-serif' },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Serif", value: 'Georgia, "Times New Roman", serif' },
  { label: "Mono", value: '"Courier New", ui-monospace, monospace' },
  { label: "Comic", value: '"Comic Sans MS", "Comic Sans", cursive' },
];

/** A single editable text layer in the editor (client-side shape). */
export type TextLayer = {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  color: string;
  fontFamily: string;
  order: number;
};

export type CanvasSize = { width: number; height: number };

/** Meme with its linked image, author, votes, and text layers (gallery query). */
export type MemeWithRelations = InstaQLEntity<
  AppSchema,
  "memes",
  {
    image: {};
    author: {};
    votes: {};
    textLayers: {};
  }
>;
