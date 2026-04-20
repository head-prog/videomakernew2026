import type { SupabaseClient } from "@supabase/supabase-js";

export interface RenderContext {
  project: {
    id: string;
    user_id: string;
    title: string;
    template: string;
    music_id: string | null;
  };
  media: Array<{
    id: string;
    file_path: string;
    file_type: "image" | "video";
    duration: number;
    order_index: number;
    transition_out: string;
    transition_duration: number;
    effect: string;
    filter: string;
    text_overlay: import("@/types").TextOverlay | null;
  }>;
  music: {
    id: string;
    file_path: string;
    title: string;
  } | null;
}

export async function loadRenderContext(
  jobId: string,
  supabase: SupabaseClient
): Promise<RenderContext> {
  const { data: job, error: jobErr } = await supabase
    .from("render_jobs")
    .select("project_id")
    .eq("id", jobId)
    .single();
  if (jobErr || !job) throw new Error(`Job not found: ${jobId}`);

  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select("id, user_id, title, template, music_id")
    .eq("id", job.project_id)
    .single();
  if (projErr || !project) throw new Error(`Project not found: ${job.project_id}`);

  const { data: media, error: mediaErr } = await supabase
    .from("project_media")
    .select("id, file_path, file_type, duration, order_index, transition_out, transition_duration, effect, filter, text_overlay")
    .eq("project_id", project.id)
    .order("order_index");
  if (mediaErr) throw new Error(`Failed to load media: ${mediaErr.message}`);

  let music = null;
  if (project.music_id) {
    const { data: musicRow } = await supabase
      .from("music")
      .select("id, file_path, title")
      .eq("id", project.music_id)
      .single();
    music = musicRow ?? null;
  }

  return { project, media: media || [], music };
}
