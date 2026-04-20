import { W, H } from "../types";

export function scaleToFit9x16(inputLabel: string, outLabel: string): string {
  return `[${inputLabel}]scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
    `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[${outLabel}]`;
}

export function scaleToCover9x16(inputLabel: string, outLabel: string): string {
  return `[${inputLabel}]scale=${W}:${H}:force_original_aspect_ratio=increase,` +
    `crop=${W}:${H},setsar=1,fps=30[${outLabel}]`;
}

export function scaleHalf9x16Side(inputLabel: string, outLabel: string): string {
  return `[${inputLabel}]scale=540:${H}:force_original_aspect_ratio=increase,` +
    `crop=540:${H},setsar=1,fps=30[${outLabel}]`;
}
