import type { SupabaseClient } from "@supabase/supabase-js";
import type { InteriorRenderContext, InteriorMediaItem } from "./types";
import path from "node:path";

export async function loadInteriorContext(
  jobId: string,
  supabase: SupabaseClient,
  workDir: string,
  localPaths: Map<string, string>,
  musicLocalPath: string | null
): Promise<InteriorRenderContext> {
  const { data: job } = await supabase
    .from("render_jobs")
    .select("project_id")
    .eq("id", jobId)
    .single();

  if (!job) throw new Error(`Job not found: ${jobId}`);

  const { data: project } = await supabase
    .from("projects")
    .select("id, user_id, title, template, music_id, project_metadata")
    .eq("id", job.project_id)
    .single();

  if (!project) throw new Error(`Project not found: ${job.project_id}`);

  const { data: media } = await supabase
    .from("project_media")
    .select("id, file_path, file_type, duration, order_index, design_category, design_label, transition_out, transition_duration, effect, filter, text_overlay")
    .eq("project_id", project.id)
    .order("order_index");

  const allMedia: InteriorMediaItem[] = (media ?? []).map((m) => ({
    ...m,
    localPath: localPaths.get(m.id),
  }));

  const mediaByCategory: Record<string, InteriorMediaItem[]> = {};
  for (const m of allMedia) {
    const cat = m.design_category ?? "uncategorized";
    if (!mediaByCategory[cat]) mediaByCategory[cat] = [];
    mediaByCategory[cat].push(m);
  }

  const { data: pairs } = await supabase
    .from("before_after_pairs")
    .select("*")
    .eq("project_id", project.id)
    .order("order_index");

  const floorPlanIds = allMedia
    .filter((m) => m.design_category === "floor_plan")
    .map((m) => m.id);

  let pins: ReturnType<typeof Array<{
    id: string; media_id: string; label: string;
    x_percent: number; y_percent: number; order_index: number;
  }>> = [];
  if (floorPlanIds.length > 0) {
    const { data: pinData } = await supabase
      .from("floor_plan_pins")
      .select("*")
      .in("media_id", floorPlanIds)
      .order("order_index");
    pins = pinData ?? [];
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("brand_settings")
    .eq("id", project.user_id)
    .single();

  let music = null;
  if (project.music_id) {
    const { data: musicRow } = await supabase
      .from("music")
      .select("id, file_path, title")
      .eq("id", project.music_id)
      .single();
    music = musicRow ?? null;
  }

  return {
    project,
    media: allMedia,
    mediaByCategory,
    pairs: pairs ?? [],
    pins: pins ?? [],
    brand: profile?.brand_settings ?? null,
    metadata: project.project_metadata ?? {},
    music,
    getLocalPath: (mediaId: string) => localPaths.get(mediaId) ?? path.join(workDir, `${mediaId}.tmp`),
    musicLocalPath,
  };
}
