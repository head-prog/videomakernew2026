import { buildClipFilter } from "./clip-builder";
import { buildTransitionChain } from "./transition-builder";
import type { TextOverlay } from "@/types";

export interface ClipBuildInput {
  localPath: string;
  type: "image" | "video";
  duration: number;
  transition_out: string;
  transition_duration: number;
  effect: string;
  filter: string;
  text_overlay: TextOverlay | null;
}

export interface FFmpegPlan {
  args: string[];
  totalDuration: number;
}

export function buildFFmpegArgs(opts: {
  clips: ClipBuildInput[];
  musicPath: string | null;
  output: string;
  width: number;
  height: number;
  fps: number;
  musicVolume?: number;
  preset?: string;
  crf?: string;
  previewMode?: boolean;
}): FFmpegPlan {
  const { clips, musicPath, output, width, height, fps, musicVolume = 0.35, previewMode = false } = opts;
  const args: string[] = [];

  // Input files
  for (const clip of clips) {
    if (clip.type === "image") {
      args.push("-loop", "1", "-t", String(clip.duration), "-i", clip.localPath);
    } else {
      args.push("-i", clip.localPath);
    }
  }

  if (musicPath) args.push("-i", musicPath);

  const musicIndex = musicPath ? clips.length : -1;
  const filterParts: string[] = [];

  // Per-clip filters
  for (let i = 0; i < clips.length; i++) {
    filterParts.push(buildClipFilter(clips[i], i, width, height, fps));
  }

  // Transitions
  const { filters: transFilters, totalDuration } = buildTransitionChain(clips);
  if (transFilters) filterParts.push(transFilters);
  else filterParts.push(`[v0]copy[vout]`);

  // Audio
  const audioMap: string[] = [];
  if (musicPath) {
    filterParts.push(`[${musicIndex}:a]volume=${musicVolume}[a]`);
    audioMap.push("-map", "[a]");
  }

  args.push(
    "-filter_complex", filterParts.join(";"),
    "-map", "[vout]",
    ...audioMap,
    "-c:v", "libx264",
    "-preset", previewMode ? "ultrafast" : (opts.preset || process.env.FFMPEG_PRESET || "medium"),
    "-crf", previewMode ? "28" : (opts.crf || process.env.FFMPEG_CRF || "23"),
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    "-threads", "0",
    "-r", String(fps),
  );

  if (musicPath) args.push("-c:a", "aac", "-b:a", previewMode ? "96k" : "192k", "-shortest");
  if (previewMode) args.push("-t", "10"); // first 10s only

  args.push("-y", output);

  return { args, totalDuration };
}
