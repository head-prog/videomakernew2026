import type { TextOverlay } from "@/types";
import path from "path";

const FONT_DIR = path.join(process.cwd(), "public", "fonts");

const SIZE_PX: Record<string, number> = { small: 36, medium: 56, large: 84, huge: 128 };

function textPosition(pos: string): string {
  switch (pos) {
    case "top":          return "x=(w-text_w)/2:y=h*0.1";
    case "center":       return "x=(w-text_w)/2:y=(h-text_h)/2";
    case "bottom":       return "x=(w-text_w)/2:y=h*0.85-text_h";
    case "top-left":     return "x=w*0.05:y=h*0.1";
    case "bottom-right": return "x=w*0.95-text_w:y=h*0.85-text_h";
    default:             return "x=(w-text_w)/2:y=(h-text_h)/2";
  }
}

function fadeExpr(fadeIn: number, fadeOut: number, duration: number): string {
  if (!fadeIn && !fadeOut) return "1.0";
  const fadeOutStart = duration - fadeOut;
  return `if(lt(t,${fadeIn}),t/${fadeIn || 0.001},if(gt(t,${fadeOutStart}),1-(t-${fadeOutStart})/${fadeOut || 0.001},1))`;
}

export function buildTextFilter(overlay: TextOverlay, duration: number): string {
  const fontMap: Record<string, string> = {
    display: path.join(FONT_DIR, "InstrumentSerif-Regular.ttf"),
    sans:    path.join(FONT_DIR, "Geist-Regular.ttf"),
    mono:    path.join(FONT_DIR, "GeistMono-Regular.ttf"),
  };
  const fontFile = fontMap[overlay.fontFamily] || fontMap.sans;

  // Escape for FFmpeg drawtext
  const escaped = overlay.text
    .replace(/\\/g, "\\\\\\\\")
    .replace(/'/g, "\u2019") // replace smart quote to avoid escaping issues
    .replace(/:/g, "\\:");

  const alpha = fadeExpr(overlay.fadeIn, overlay.fadeOut, duration);
  const pos = textPosition(overlay.position);

  let filter = `drawtext=fontfile='${fontFile}':text='${escaped}':fontsize=${SIZE_PX[overlay.size] || 56}:fontcolor=${overlay.color}@${alpha}:${pos}`;

  if (overlay.bgColor) {
    filter += `:box=1:boxcolor=${overlay.bgColor}@${overlay.bgOpacity ?? 0.5}:boxborderw=20`;
  }

  return filter;
}
