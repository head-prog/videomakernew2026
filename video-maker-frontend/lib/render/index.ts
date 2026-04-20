import fs from "fs/promises";
import os from "os";
import path from "path";
import { createServiceClient } from "@/lib/supabase/service";
import { loadRenderContext } from "./context";
import { downloadMedia, downloadMusic } from "./downloader";
import { preprocessMedia } from "./preprocessor";
import { executeFFmpeg } from "./ffmpeg-executor";
import { generateThumbnail } from "./thumbnail";
import { uploadOutput } from "./uploader";
import { cleanup } from "./cleanup";
import { buildFFmpegArgs } from "./ffmpeg-builder";
import { isInteriorTemplate } from "@/lib/interior-templates";
import { loadInteriorContext, buildInteriorTemplate } from "./interior";
import type { SupabaseClient } from "@supabase/supabase-js";

async function updateProgress(supabase: SupabaseClient, jobId: string, progress: number) {
  await supabase.from("render_jobs").update({ progress: Math.round(progress) }).eq("id", jobId);
}

export async function renderVideo(jobId: string, preview = false): Promise<void> {
  const supabase = createServiceClient();
  const workDir = path.join(os.tmpdir(), `reel-${jobId}${preview ? "-prev" : ""}`);
  let projectId: string | null = null;

  try {
    await supabase.from("render_jobs").update({
      status: "processing",
      started_at: new Date().toISOString(),
    }).eq("id", jobId);

    const ctx = await loadRenderContext(jobId, supabase);
    projectId = ctx.project.id;

    await fs.mkdir(workDir, { recursive: true });

    // Download all media
    const downloaded = await downloadMedia(ctx.media, workDir, supabase, (p) =>
      updateProgress(supabase, jobId, 5 + p * 0.20)
    );

    let musicFile: string | null = null;
    if (ctx.music && !preview) {
      try {
        musicFile = await downloadMusic(ctx.music.file_path, workDir, supabase);
      } catch (e) {
        console.warn(`[render ${jobId}] Music download failed:`, e);
      }
    }

    const processed = await preprocessMedia(downloaded, workDir, (p) =>
      updateProgress(supabase, jobId, 25 + p * 0.10)
    );
    await updateProgress(supabase, jobId, 35);

    const outputPath = path.join(workDir, "output.mp4");

    // Build local path lookup for interior context
    const localPaths = new Map<string, string>(
      processed.map((f) => {
        const media = ctx.media.find((m) => m.order_index === f.order);
        return media ? [media.id, f.localPath] : null;
      }).filter((x): x is [string, string] => x !== null)
    );

    let args: string[];
    let totalDuration: number;

    if (isInteriorTemplate(ctx.project.template) && !preview) {
      // Interior template path
      const interiorCtx = await loadInteriorContext(
        jobId, supabase, workDir, localPaths, musicFile
      );

      const result = await buildInteriorTemplate(
        ctx.project.template,
        interiorCtx,
        workDir
      );
      args = [...result.args, "-y", outputPath];
      totalDuration = result.totalDuration;
    } else {
      // General template path
      if (ctx.media.length < 2) throw new Error("At least 2 media items required");

      const clips = processed.sort((a, b) => a.order - b.order).map((f) => {
        const mediaItem = ctx.media.find((m) => m.order_index === f.order);
        return {
          localPath: f.localPath,
          type: f.type,
          duration: mediaItem?.duration ?? 3,
          transition_out: mediaItem?.transition_out ?? "fade",
          transition_duration: mediaItem?.transition_duration ?? 0.5,
          effect: mediaItem?.effect ?? "none",
          filter: mediaItem?.filter ?? "none",
          text_overlay: mediaItem?.text_overlay ?? null,
        };
      });

      const w = preview ? 320 : 1920;
      const h = preview ? 180 : 1080;
      const fps = preview ? 10 : 30;

      const result = buildFFmpegArgs({
        clips, musicPath: musicFile,
        output: outputPath,
        width: w, height: h, fps,
        previewMode: preview,
      });
      args = result.args;
      totalDuration = result.totalDuration;
    }

    await executeFFmpeg(args, totalDuration, (p) =>
      updateProgress(supabase, jobId, 35 + p * 0.50)
    );
    await updateProgress(supabase, jobId, 85);

    const thumbPath = await generateThumbnail(outputPath, workDir);
    await updateProgress(supabase, jobId, 90);

    const urls = await uploadOutput({
      videoPath: outputPath,
      thumbnailPath: thumbPath,
      userId: ctx.project.user_id,
      projectId: ctx.project.id,
      supabase,
      preview,
    });
    await updateProgress(supabase, jobId, 99);

    await supabase.from("render_jobs").update({
      status: "completed", progress: 100,
      completed_at: new Date().toISOString(),
    }).eq("id", jobId);

    if (!preview) {
      await supabase.from("projects").update({
        status: "completed", progress: 100,
        output_url: urls.video,
        thumbnail_url: urls.thumbnail,
      }).eq("id", ctx.project.id);
    }

    console.log(`[render ${jobId}] Done (preview=${preview}):`, urls.video);

  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error(`[render ${jobId}] FAILED:`, error);
    await supabase.from("render_jobs").update({
      status: "failed", error_message: msg,
      completed_at: new Date().toISOString(),
    }).eq("id", jobId);
    if (projectId && !preview) {
      await supabase.from("projects").update({ status: "failed" }).eq("id", projectId);
    }
  } finally {
    await cleanup(workDir);
  }
}
