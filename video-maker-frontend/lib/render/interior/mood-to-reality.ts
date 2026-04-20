import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT } from "./types";

const MOOD_DUR = 2.5;
const AFTER_DUR = 3;

export async function buildMoodToReality(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: "Mood → Reality",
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

  const moods = ctx.mediaByCategory["mood_board"] ?? [];
  const afters = ctx.mediaByCategory["after_photo"] ?? [];
  const count = Math.min(moods.length, afters.length, 4);

  const inputs: string[] = ["-loop", "1", "-t", "2", "-i", introPath];
  const filters: string[] = [];
  let inputIndex = 1;
  const segments: string[] = ["intro_seg"];

  filters.push(scaleToCover9x16("0:v", "intro_raw"));
  filters.push("[intro_raw]trim=duration=2,setpts=PTS-STARTPTS[intro_seg]");

  for (let i = 0; i < count; i++) {
    const mood = moods[i];
    const after = afters[i];

    // Mood board clip
    const mIdx = inputIndex++;
    inputs.push("-loop", "1", "-t", String(MOOD_DUR + 0.5), "-i", ctx.getLocalPath(mood.id));
    filters.push(scaleToCover9x16(`${mIdx}:v`, `raw_m${i}`));
    filters.push(
      `[raw_m${i}]drawtext=text='VISION':x=(w-text_w)/2:y=h-100:` +
        `fontcolor=white:fontsize=36:box=1:boxcolor=black@0.4:boxborderw=16:font=serif[seg_m${i}]`
    );
    segments.push(`seg_m${i}`);

    // After clip
    const aIdx = inputIndex++;
    inputs.push("-loop", "1", "-t", String(AFTER_DUR + 0.5), "-i", ctx.getLocalPath(after.id));
    filters.push(scaleToCover9x16(`${aIdx}:v`, `raw_a${i}`));
    filters.push(
      `[raw_a${i}]drawtext=text='REALITY':x=(w-text_w)/2:y=h-100:` +
        `fontcolor=white:fontsize=36:box=1:boxcolor=black@0.4:boxborderw=16:font=serif[seg_a${i}]`
    );
    segments.push(`seg_a${i}`);
  }

  // If we have extra media, add them
  const remaining = [...(ctx.mediaByCategory["after_photo"] ?? []).slice(count),
    ...(ctx.mediaByCategory["site_video"] ?? []).slice(0, 2)];
  for (const clip of remaining.slice(0, 2)) {
    const idx = inputIndex++;
    inputs.push("-loop", "1", "-t", "3.5", "-i", ctx.getLocalPath(clip.id));
    filters.push(scaleToCover9x16(`${idx}:v`, `raw_r${idx}`));
    filters.push(`[raw_r${idx}]null[seg_r${idx}]`);
    segments.push(`seg_r${idx}`);
  }

  const outroIdx = inputIndex;
  inputs.push("-loop", "1", "-t", "2", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, "outro_raw"));
  filters.push("[outro_raw]trim=duration=2,setpts=PTS-STARTPTS[outro_seg]");
  segments.push("outro_seg");

  const concatIn = segments.map((s) => `[${s}]`).join("");
  filters.push(`${concatIn}concat=n=${segments.length}:v=1:a=0[vout]`);

  const totalDuration = 2 + count * (MOOD_DUR + AFTER_DUR) + 2;

  const musicInputIdx = inputIndex + 1;
  const { filters: audioFilters, audioMap } = buildAudioMix(
    ctx.musicLocalPath ? musicInputIdx : null,
    [],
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
