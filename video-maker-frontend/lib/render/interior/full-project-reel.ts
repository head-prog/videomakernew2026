import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT } from "./types";

const IMAGE_DURATION = 3;
const VIDEO_MAX = 10;

export async function buildFullProjectReel(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: ctx.project.title,
    subtitle: ctx.metadata?.location ?? "Interior Design",
    brand: ctx.brand,
    output: introPath,
  });
  await generateBrandCard({
    type: "outro",
    studioName: ctx.brand?.studio_name ?? ctx.project.title,
    handle: ctx.brand?.studio_handle ?? "",
    brand: ctx.brand,
    output: outroPath,
  });

  // Sort media: site_videos first, then before→after sequence, then materials
  const order = ["site_video", "before_photo", "after_photo", "render_3d", "material", "mood_board", "uncategorized"];
  const sorted = [...ctx.media].sort((a, b) => {
    const ai = order.indexOf(a.design_category ?? "uncategorized");
    const bi = order.indexOf(b.design_category ?? "uncategorized");
    return ai - bi;
  }).slice(0, 12);

  const inputs: string[] = ["-loop", "1", "-t", "2", "-i", introPath];
  const filters: string[] = [];
  let inputIndex = 1;
  const videoAudioIndices: number[] = [];
  const segments: string[] = ["intro_seg"];

  filters.push(scaleToCover9x16("0:v", "intro_raw"));
  filters.push("[intro_raw]trim=duration=2,setpts=PTS-STARTPTS[intro_seg]");

  for (const clip of sorted) {
    const localPath = ctx.getLocalPath(clip.id);
    const isVideo = clip.file_type === "video";
    const dur = isVideo ? Math.min(clip.duration || VIDEO_MAX, VIDEO_MAX) : IMAGE_DURATION;
    const idx = inputIndex++;
    const segLabel = `seg${idx}`;

    if (isVideo) {
      inputs.push("-i", localPath);
      videoAudioIndices.push(idx);
    } else {
      inputs.push("-loop", "1", "-t", String(dur + 0.5), "-i", localPath);
    }

    filters.push(scaleToCover9x16(`${idx}:v`, `raw${idx}`));

    // Add category label or location overlay
    const overlay = clip.design_category === "before_photo" ? "BEFORE"
      : clip.design_category === "after_photo" ? "AFTER"
      : clip.design_label ?? null;

    if (overlay) {
      filters.push(
        `[raw${idx}]drawtext=text='${overlay.replace(/'/g, "\\'")}':` +
          `x=(w-text_w)/2:y=h-100:fontcolor=white:fontsize=34:` +
          `box=1:boxcolor=black@0.4:boxborderw=16:font=sans-serif[${segLabel}]`
      );
    } else {
      filters.push(`[raw${idx}]null[${segLabel}]`);
    }

    segments.push(segLabel);
  }

  const outroIdx = inputIndex;
  inputs.push("-loop", "1", "-t", "2", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, "outro_raw"));
  filters.push("[outro_raw]trim=duration=2,setpts=PTS-STARTPTS[outro_seg]");
  segments.push("outro_seg");

  const concatIn = segments.map((s) => `[${s}]`).join("");
  filters.push(`${concatIn}concat=n=${segments.length}:v=1:a=0[vout]`);

  const imageDuration = sorted.filter((m) => m.file_type === "image").length * IMAGE_DURATION;
  const videoDuration = sorted.filter((m) => m.file_type === "video").reduce((s, m) => s + Math.min(m.duration || VIDEO_MAX, VIDEO_MAX), 0);
  const totalDuration = 2 + imageDuration + videoDuration + 2;

  const musicInputIdx = inputIndex + 1;
  const { filters: audioFilters, audioMap } = buildAudioMix(
    ctx.musicLocalPath ? musicInputIdx : null,
    videoAudioIndices,
    totalDuration
  );
  filters.push(...audioFilters);

  const musicInputs: string[] = ctx.musicLocalPath
    ? ["-i", ctx.musicLocalPath]
    : ["-f", "lavfi", "-i", `aevalsrc=0:d=${totalDuration}`];

  return {
    args: [
      ...inputs,
      ...musicInputs,
      "-filter_complex", filters.join(";"),
      "-map", "[vout]",
      "-map", audioMap,
      ...STANDARD_9_16_OUTPUT,
    ],
    totalDuration,
  };
}
