import { buildEffectFilter } from "./effect-builder";
import { buildColorFilter } from "./filter-builder";
import { buildTextFilter } from "./text-builder";
import type { TextOverlay } from "@/types";

interface ClipData {
  effect: string;
  filter: string;
  text_overlay: TextOverlay | null;
  duration: number;
  type: "image" | "video";
}

export function buildClipFilter(
  clip: ClipData,
  inputIndex: number,
  w: number,
  h: number,
  fps: number
): string {
  const parts: string[] = [];
  parts.push(`scale=${w}:${h}:force_original_aspect_ratio=decrease`);
  parts.push(`pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`);
  parts.push(`setsar=1`);
  parts.push(`fps=${fps}`);

  const effect = buildEffectFilter(clip.effect, clip.duration, w, h);
  if (effect) parts.push(effect);

  const color = buildColorFilter(clip.filter);
  if (color) parts.push(color);

  if (clip.text_overlay) {
    parts.push(buildTextFilter(clip.text_overlay, clip.duration));
  }

  return `[${inputIndex}:v]${parts.join(",")}[v${inputIndex}]`;
}
