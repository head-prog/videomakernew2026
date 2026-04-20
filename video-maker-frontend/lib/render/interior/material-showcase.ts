import path from "node:path";
import type { InteriorRenderContext } from "./types";
import { generateBrandCard } from "./shared/brand-cards";
import { scaleToCover9x16 } from "./shared/scale-filter";
import { buildAudioMix } from "./shared/audio";
import { STANDARD_9_16_OUTPUT, W, H } from "./types";

const CLIP_DURATION = 3;
const FADE_DUR = 0.4;

export async function buildMaterialShowcase(
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  const materials = ctx.mediaByCategory["material"] ?? [];
  const uncategorized = ctx.mediaByCategory["uncategorized"] ?? [];
  const clips = [...materials, ...uncategorized].filter((m) => m.file_type === "image").slice(0, 8);

  if (clips.length < 1) {
    // Fall back to any image/video
    clips.push(...ctx.media.filter((m) => m.file_type === "image").slice(0, 6));
  }

  const introPath = path.join(workDir, "intro.png");
  const outroPath = path.join(workDir, "outro.png");

  await generateBrandCard({
    type: "intro",
    title: ctx.project.title,
    subtitle: "Material Palette",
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

  // Build inputs: intro + clips + outro
  const inputs: string[] = [];
  const filters: string[] = [];
  const segments: string[] = [];

  // Intro (1.5s static image)
  inputs.push("-loop", "1", "-t", "1.5", "-i", introPath);
  filters.push(scaleToCover9x16("0:v", "s0"));
  filters.push(`[s0]trim=duration=1.5,setpts=PTS-STARTPTS[seg0]`);
  segments.push("seg0");

  // Material clips
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const inputIdx = i + 1;
    const localPath = ctx.getLocalPath(clip.id);
    const dur = CLIP_DURATION;

    if (clip.file_type === "image") {
      inputs.push("-loop", "1", "-t", String(dur + 0.5), "-i", localPath);
    } else {
      inputs.push("-i", localPath);
    }

    const rawLabel = `raw${inputIdx}`;
    const scaledLabel = `scaled${inputIdx}`;
    const segLabel = `seg${inputIdx}`;

    filters.push(scaleToCover9x16(`${inputIdx}:v`, rawLabel));

    // Add material label if present
    const label = clip.design_label || clip.id.slice(0, 8);
    filters.push(
      `[${rawLabel}]drawtext=` +
        `text='${label.replace(/'/g, "\\'").toUpperCase()}':` +
        `x=(w-text_w)/2:y=h-120:` +
        `fontcolor=white:fontsize=36:` +
        `box=1:boxcolor=black@0.5:boxborderw=20:` +
        `alpha='if(lt(t,0.3),t/0.3,if(lt(t,${dur - 0.3}),1,(${dur}-t)/0.3))':` +
        `font=serif` +
        `[${scaledLabel}]`
    );
    filters.push(`[${scaledLabel}]trim=duration=${dur},setpts=PTS-STARTPTS[${segLabel}]`);
    segments.push(segLabel);
  }

  // Outro (1.5s)
  const outroIdx = clips.length + 1;
  inputs.push("-loop", "1", "-t", "1.5", "-i", outroPath);
  filters.push(scaleToCover9x16(`${outroIdx}:v`, `outro_raw`));
  filters.push(`[outro_raw]trim=duration=1.5,setpts=PTS-STARTPTS[seg${outroIdx}]`);
  segments.push(`seg${outroIdx}`);

  // Fade chain
  let lastLabel = segments[0];
  let offset = CLIP_DURATION;

  for (let i = 1; i < segments.length; i++) {
    const isLast = i === segments.length - 1;
    const outLabel = isLast ? "vout" : `fade${i}`;
    filters.push(
      `[${lastLabel}][${segments[i]}]` +
        (i === 1 || i === segments.length - 1
          ? `blend=all_expr='A*(1-T/${FADE_DUR})+B*(T/${FADE_DUR})'`
          : `blend=all_expr='A*(1-T/${FADE_DUR})+B*(T/${FADE_DUR})'`) +
        `[${outLabel}]`
    );
    // blend doesn't chain well — use concat + fade instead
    lastLabel = outLabel;
    offset += CLIP_DURATION - FADE_DUR;
  }

  // Actually use concat with no transition (simpler, reliable)
  const concatInputs = segments.map((s) => `[${s}]`).join("");
  filters.length = 0; // reset

  for (let i = 0; i < segments.length; i++) {
    const segSrc = i === 0 ? "0:v" : i === clips.length + 1 ? `${clips.length + 1}:v` : `${i}:v`;
    const dur = i === 0 || i === clips.length + 1 ? 1.5 : CLIP_DURATION;
    const clip = i > 0 && i <= clips.length ? clips[i - 1] : null;
    const rawL = `raw${i}`;
    const segL = `seg${i}`;

    filters.push(scaleToCover9x16(segSrc, rawL));

    if (clip?.design_label) {
      const label = clip.design_label.toUpperCase();
      filters.push(
        `[${rawL}]drawtext=text='${label.replace(/'/g, "\\'")}':x=(w-text_w)/2:y=h-120:` +
          `fontcolor=white:fontsize=36:box=1:boxcolor=black@0.5:boxborderw=20:font=serif[${segL}]`
      );
    } else {
      filters.push(`[${rawL}]null[${segL}]`);
    }
    // loop tag for image
    if ((i === 0 || i === clips.length + 1 || (clip && clip.file_type === "image")) && dur > 0) {
      // handled by input loop flag
    }
  }

  const totalSegs = clips.length + 2; // intro + clips + outro
  const concatStr = Array.from({ length: totalSegs }, (_, i) => `[seg${i}]`).join("");
  filters.push(`${concatStr}concat=n=${totalSegs}:v=1:a=0[vout]`);

  const totalDuration = 1.5 + clips.length * CLIP_DURATION + 1.5;

  // Audio
  const musicIdx = ctx.musicLocalPath ? clips.length + 2 : null;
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
