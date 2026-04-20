import type { TemplateItem, TemplateBuildInput, TemplateBuildOutput } from "./types";

const XFADE_MAP: Record<string, string> = {
  fade: "fade",
  slide: "slideleft",
  dissolve: "dissolve",
  pop: "zoomin",
  cut: "fade",
  zoom: "zoomin",
};

export interface TemplateOptions {
  transitionName: string;
  transitionDuration: number;
  kenBurns: boolean;
  musicVolume: number;
  warmTone: boolean;
  saturationBoost: boolean;
  vignette: boolean;
  loopMusic: boolean;
}

export function buildTemplate(
  input: TemplateBuildInput,
  opts: TemplateOptions
): TemplateBuildOutput {
  const { items, musicPath, output, resolution, fps } = input;
  const { width, height } = resolution;
  const xfade = XFADE_MAP[opts.transitionName] || "fade";
  const td = opts.transitionDuration;

  const args: string[] = [];

  // Input files
  for (const item of items) {
    if (item.type === "image") {
      args.push("-loop", "1", "-t", String(item.duration), "-i", item.localPath);
    } else {
      args.push("-i", item.localPath);
    }
  }

  if (musicPath) {
    if (opts.loopMusic) args.push("-stream_loop", "-1");
    args.push("-i", musicPath);
  }

  const musicIndex = musicPath ? items.length : -1;
  const filterParts: string[] = [];

  // Scale + normalize each clip
  for (let i = 0; i < items.length; i++) {
    let vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps}`;
    if (opts.kenBurns && items[i].type === "image") {
      const frames = Math.round(items[i].duration * fps);
      vf += `,zoompan=z='min(zoom+0.0015,1.5)':d=${frames}:s=${width}x${height}`;
    }
    if (opts.warmTone) vf += ",eq=gamma_r=1.02:gamma_g=1.0:gamma_b=0.98";
    if (opts.saturationBoost) vf += ",eq=saturation=1.2";
    filterParts.push(`[${i}:v]${vf}[v${i}]`);
  }

  // Chain xfade transitions
  let totalDuration = 0;
  for (const item of items) totalDuration += item.duration;

  if (items.length === 1) {
    // Single clip — no transition needed
    filterParts.push(`[v0]copy[vout]`);
  } else if (opts.transitionName === "cut") {
    // Hard cuts — concat
    const streams = items.map((_, i) => `[v${i}]`).join("");
    filterParts.push(`${streams}concat=n=${items.length}:v=1:a=0[vout]`);
  } else {
    // xfade chain
    let offset = items[0].duration - td;
    let prev = "v0";
    for (let i = 1; i < items.length; i++) {
      const outLabel = i === items.length - 1 ? "vout" : `x${i}`;
      filterParts.push(`[${prev}][v${i}]xfade=transition=${xfade}:duration=${td}:offset=${offset.toFixed(2)}[${outLabel}]`);
      offset += items[i].duration - td;
      prev = outLabel;
    }
    totalDuration -= td * (items.length - 1);
  }

  // Audio
  let audioMap: string[] = [];
  if (musicPath) {
    filterParts.push(`[${musicIndex}:a]volume=${opts.musicVolume}[a]`);
    audioMap = ["-map", "[a]"];
  }

  const filterComplex = filterParts.join(";");

  args.push(
    "-filter_complex", filterComplex,
    "-map", "[vout]",
    ...audioMap,
    "-c:v", "libx264",
    "-preset", process.env.FFMPEG_PRESET || "medium",
    "-crf", process.env.FFMPEG_CRF || "23",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    "-threads", "0",
    "-r", String(fps),
  );

  if (musicPath) {
    args.push("-c:a", "aac", "-b:a", "192k", "-shortest");
  }

  args.push("-y", output);

  return { args, totalDuration: Math.max(totalDuration, 0.1) };
}
