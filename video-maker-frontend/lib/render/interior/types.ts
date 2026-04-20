import type { BrandSettings, ProjectMetadata } from "@/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface InteriorMediaItem {
  id: string;
  file_path: string;
  file_type: "image" | "video";
  duration: number;
  order_index: number;
  design_category: string | null;
  design_label: string | null;
  transition_out: string;
  transition_duration: number;
  effect: string;
  filter: string;
  text_overlay: unknown;
  localPath?: string;
}

export interface BeforeAfterPairRecord {
  id: string;
  before_media_id: string;
  after_media_id: string;
  room_label: string | null;
  order_index: number;
}

export interface FloorPlanPinRecord {
  id: string;
  media_id: string;
  label: string;
  x_percent: number;
  y_percent: number;
  order_index: number;
}

export interface InteriorProjectRecord {
  id: string;
  user_id: string;
  title: string;
  template: string;
  music_id: string | null;
  project_metadata: ProjectMetadata | null;
}

export interface InteriorRenderContext {
  project: InteriorProjectRecord;
  media: InteriorMediaItem[];
  mediaByCategory: Record<string, InteriorMediaItem[]>;
  pairs: BeforeAfterPairRecord[];
  pins: FloorPlanPinRecord[];
  brand: BrandSettings | null;
  metadata: ProjectMetadata;
  music: { id: string; file_path: string; title: string } | null;
  getLocalPath: (mediaId: string) => string;
  musicLocalPath: string | null;
}

export const STANDARD_9_16_OUTPUT = [
  "-c:v", "libx264",
  "-preset", "medium",
  "-crf", "22",
  "-pix_fmt", "yuv420p",
  "-movflags", "+faststart",
  "-r", "30",
  "-c:a", "aac",
  "-b:a", "192k",
];

export const W = 1080;
export const H = 1920;
export const FPS = 30;
