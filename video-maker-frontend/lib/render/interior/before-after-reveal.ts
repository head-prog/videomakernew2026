import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleHalf9x16Side, scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT } from "./types";

const SPLIT_DURATION = 2;   // show split screen
const REVEAL_DURATION = 3;  // show after-only

export async function buildBeforeAfterReveal(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const pairs = ctx.pairs.slice(0, 3);

  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: "Before → After",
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

  const inputs: string[] = ["-loop", "1", "-t", "2", "-i", introPath];
  const filters: string[] = [];
  let inputIndex = 1;

  // Segments: intro + (split+reveal)*pairs + outro
  const segments: string[] = ["intro_seg"];
  filters.push(scaleToCover9x16("0:v", "intro_raw"));
  filters.push("[intro_raw]trim=duration=2,setpts=PTS-STARTPTS[intro_seg]");

  for (let pi = 0; pi < pairs.length; pi++) {
    const pair = pairs[pi];
    const beforeMedia = ctx.media.find((m) => m.id === pair.before_media_id);
    const afterMedia = ctx.media.find((m) => m.id === pair.after_media_id);

    if (!beforeMedia || !afterMedia) continue;

    const beforeIdx = inputIndex++;
    const afterIdx = inputIndex++;

    inputs.push("-loop", "1", "-t", String(SPLIT_DURATION + 0.5), "-i", ctx.getLocalPath(beforeMedia.id));
    inputs.push("-loop", "1", "-t", String(REVEAL_DURATION + 0.5), "-i", ctx.getLocalPath(afterMedia.id));

    // Split screen: before (left half) | after (right half)
    const bL = `b${pi}_l`;
    const aR = `a${pi}_r`;
    const splitSeg = `split${pi}`;
    const revealSeg = `reveal${pi}`;

    filters.push(scaleHalf9x16Side(`${beforeIdx}:v`, bL));
    filters.push(scaleHalf9x16Side(`${afterIdx}:v`, aR));
    filters.push(
      `[${bL}][${aR}]hstack=inputs=2[stacked${pi}]`,
      `[stacked${pi}]drawtext=text='BEFORE':x=135-text_w/2:y=h-80:fontcolor=white:fontsize=32:` +
        `box=1:boxcolor=black@0.5:boxborderw=12:font=sans-serif,` +
        `drawtext=text='AFTER':x=810-text_w/2:y=h-80:fontcolor=white:fontsize=32:` +
        `box=1:boxcolor=black@0.5:boxborderw=12:font=sans-serif[${splitSeg}]`
    );

    // After-only reveal
    filters.push(scaleToCover9x16(`${afterIdx}:v`, `aft${pi}_full`));
    if (pair.room_label) {
      filters.push(
        `[aft${pi}_full]drawtext=text='${pair.room_label.replace(/'/g, "\\'")}':` +
          `x=(w-text_w)/2:y=h-120:fontcolor=white:fontsize=40:` +
          `box=1:boxcolor=black@0.4:boxborderw=20:font=serif[${revealSeg}]`
      );
    } else {
      filters.push(`[aft${pi}_full]null[${revealSeg}]`);
    }

    segments.push(splitSeg, revealSeg);
  }

  // Outro
  const outroIdx = inputIndex;
  inputs.push("-loop", "1", "-t", "2", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, "outro_raw"));
  filters.push("[outro_raw]trim=duration=2,setpts=PTS-STARTPTS[outro_seg]");
  segments.push("outro_seg");

  // Concat all segments
  const concatIn = segments.map((s) => `[${s}]`).join("");
  filters.push(`${concatIn}concat=n=${segments.length}:v=1:a=0[vout]`);

  const totalDuration = 2 + pairs.length * (SPLIT_DURATION + REVEAL_DURATION) + 2;

  const musicIdx = ctx.musicLocalPath ? inputIndex + 1 : null;
  const { filters: audioFilters, audioMap } = buildAudioMix(musicIdx, [], totalDuration);
  filters.push(...audioFilters);

  const musicInputs: string[] = ctx.musicLocalPath
    ? ["-i", ctx.musicLocalPath]
    : ["-f", "lavfi", "-i", `aevalsrc=0:d=${totalDuration}`];

  const args = [
    ...inputs,
    ...musicInputs,
    "-filter_complex", filters.join(";"),
    "-map", "[vout]",
    "-map", audioMap,
    ...STANDARD_9_16_OUTPUT,
  ];

  return { args, totalDuration };
}
