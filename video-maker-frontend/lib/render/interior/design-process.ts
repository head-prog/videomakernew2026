import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT } from "./types";

const IMG_DUR = 3;
const VIDEO_MAX = 8;

export async function buildDesignProcess(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: "The Process",
    subtitle: ctx.project.title,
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

  // Ordered phases: mood_board → render_3d → before_photo → after_photo → site_video
  const phases: { cat: string; label: string }[] = [
    { cat: "mood_board", label: "Inspiration" },
    { cat: "render_3d", label: "3D Vision" },
    { cat: "before_photo", label: "The Space" },
    { cat: "after_photo", label: "The Result" },
    { cat: "site_video", label: "Walkthrough" },
  ];

  const inputs: string[] = ["-loop", "1", "-t", "2", "-i", introPath];
  const filters: string[] = [];
  let inputIndex = 1;
  const videoAudioIndices: number[] = [];
  const segments: string[] = ["intro_seg"];

  filters.push(scaleToCover9x16("0:v", "intro_raw"));
  filters.push("[intro_raw]trim=duration=2,setpts=PTS-STARTPTS[intro_seg]");

  for (const phase of phases) {
    const phaseMedia = (ctx.mediaByCategory[phase.cat] ?? []).slice(0, 2);
    for (const clip of phaseMedia) {
      const isVideo = clip.file_type === "video";
      const dur = isVideo ? Math.min(clip.duration || VIDEO_MAX, VIDEO_MAX) : IMG_DUR;
      const idx = inputIndex++;
      const segLabel = `seg${idx}`;

      if (isVideo) {
        inputs.push("-i", ctx.getLocalPath(clip.id));
        videoAudioIndices.push(idx);
      } else {
        inputs.push("-loop", "1", "-t", String(dur + 0.5), "-i", ctx.getLocalPath(clip.id));
      }

      filters.push(scaleToCover9x16(`${idx}:v`, `raw${idx}`));
      filters.push(
        `[raw${idx}]drawtext=text='${phase.label.toUpperCase()}':` +
          `x=(w-text_w)/2:y=120:fontcolor=white:fontsize=38:` +
          `box=1:boxcolor=black@0.5:boxborderw=18:font=serif[${segLabel}]`
      );
      segments.push(segLabel);
    }
  }

  const outroIdx = inputIndex;
  inputs.push("-loop", "1", "-t", "2", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, "outro_raw"));
  filters.push("[outro_raw]trim=duration=2,setpts=PTS-STARTPTS[outro_seg]");
  segments.push("outro_seg");

  const concatIn = segments.map((s) => `[${s}]`).join("");
  filters.push(`${concatIn}concat=n=${segments.length}:v=1:a=0[vout]`);

  const clipCount = segments.length - 2;
  const totalDuration = 2 + clipCount * IMG_DUR + 2;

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
    args: [...inputs, ...musicInputs, "-filter_complex", filters.join(";"), "-map", "[vout]", "-map", audioMap, ...STANDARD_9_16_OUTPUT],
    totalDuration,
  };
}
