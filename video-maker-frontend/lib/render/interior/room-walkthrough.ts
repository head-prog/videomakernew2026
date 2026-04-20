import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT } from "./types";

const VIDEO_MAX = 15;
const IMG_DUR = 3;

export async function buildRoomWalkthrough(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: "The Walkthrough",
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

  const floorPlans = ctx.mediaByCategory["floor_plan"] ?? [];
  const siteVideos = ctx.mediaByCategory["site_video"] ?? [];
  const afterPhotos = ctx.mediaByCategory["after_photo"] ?? [];

  const inputs: string[] = ["-loop", "1", "-t", "2", "-i", introPath];
  const filters: string[] = [];
  let inputIndex = 1;
  const videoAudioIndices: number[] = [];
  const segments: string[] = ["intro_seg"];

  filters.push(scaleToCover9x16("0:v", "intro_raw"));
  filters.push("[intro_raw]trim=duration=2,setpts=PTS-STARTPTS[intro_seg]");

  // Floor plan with pins annotated (if any)
  if (floorPlans.length > 0) {
    const fp = floorPlans[0];
    const dur = IMG_DUR + ctx.pins.length * 0.5;
    inputs.push("-loop", "1", "-t", String(dur + 0.5), "-i", ctx.getLocalPath(fp.id));
    const idx = inputIndex++;
    filters.push(scaleToCover9x16(`${idx}:v`, `fp_raw`));

    // Overlay room pin labels via drawtext
    let fpFilter = `[fp_raw]`;
    const pinsOnFp = ctx.pins.filter((p) => p.media_id === fp.id);
    for (const pin of pinsOnFp) {
      const x = Math.round((pin.x_percent / 100) * 1080);
      const y = Math.round((pin.y_percent / 100) * 1920);
      const label = pin.label.replace(/'/g, "\\'");
      fpFilter += `drawtext=text='${label}':x=${x}-text_w/2:y=${y}-text_h/2:` +
        `fontcolor=white:fontsize=28:box=1:boxcolor=black@0.6:boxborderw=10:font=sans-serif,`;
    }
    // Strip trailing comma and close
    const fpChain = fpFilter.endsWith(",")
      ? fpFilter.slice(0, -1) + `[seg_fp]`
      : fpFilter + `null[seg_fp]`;
    filters.push(fpChain);
    segments.push("seg_fp");
  }

  // After photos as room snapshots
  for (const clip of afterPhotos.slice(0, 4)) {
    const idx = inputIndex++;
    inputs.push("-loop", "1", "-t", String(IMG_DUR + 0.5), "-i", ctx.getLocalPath(clip.id));
    filters.push(scaleToCover9x16(`${idx}:v`, `raw_ap${idx}`));
    filters.push(`[raw_ap${idx}]null[seg_ap${idx}]`);
    segments.push(`seg_ap${idx}`);
  }

  // Site videos
  for (const vid of siteVideos.slice(0, 2)) {
    const dur = Math.min(vid.duration || VIDEO_MAX, VIDEO_MAX);
    const idx = inputIndex++;
    inputs.push("-i", ctx.getLocalPath(vid.id));
    videoAudioIndices.push(idx);
    filters.push(scaleToCover9x16(`${idx}:v`, `raw_sv${idx}`));
    filters.push(`[raw_sv${idx}]null[seg_sv${idx}]`);
    segments.push(`seg_sv${idx}`);
  }

  const outroIdx = inputIndex;
  inputs.push("-loop", "1", "-t", "2", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, "outro_raw"));
  filters.push("[outro_raw]trim=duration=2,setpts=PTS-STARTPTS[outro_seg]");
  segments.push("outro_seg");

  const concatIn = segments.map((s) => `[${s}]`).join("");
  filters.push(`${concatIn}concat=n=${segments.length}:v=1:a=0[vout]`);

  const imgCount = afterPhotos.slice(0, 4).length + floorPlans.slice(0, 1).length;
  const vidDur = siteVideos.slice(0, 2).reduce((s, v) => s + Math.min(v.duration || VIDEO_MAX, VIDEO_MAX), 0);
  const totalDuration = 2 + imgCount * IMG_DUR + vidDur + 2;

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
