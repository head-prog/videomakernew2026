export type ProjectStatus = "draft" | "rendering" | "completed" | "failed";

export type MediaType = "image" | "video";

export type Template =
  | "cinematic"
  | "travel"
  | "wedding"
  | "birthday"
  | "minimal"
  | "vibrant"
  | "before_after_reveal"
  | "room_walkthrough"
  | "design_process"
  | "mood_to_reality"
  | "material_showcase"
  | "full_project_reel";

export type DesignCategory =
  | "site_video"
  | "render_3d"
  | "floor_plan"
  | "before_photo"
  | "after_photo"
  | "material"
  | "mood_board"
  | "brand_asset";

export interface Project {
  id: string;
  user_id: string;
  title: string;
  status: ProjectStatus;
  template: Template;
  music_id: string | null;
  output_url: string | null;
  progress: number;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export type ClipEffect = "none" | "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "ken-burns";
export type ClipFilter = "none" | "warm" | "cool" | "vintage" | "bw" | "vivid" | "fade";
export type TextPosition = "top" | "center" | "bottom" | "top-left" | "bottom-right";
export type TextSize = "small" | "medium" | "large" | "huge";
export type FontFamily = "display" | "sans" | "mono";

export interface TextOverlay {
  text: string;
  position: TextPosition;
  size: TextSize;
  color: string;
  fontFamily: FontFamily;
  fadeIn: number;
  fadeOut: number;
  bgColor?: string;
  bgOpacity?: number;
}

export interface ProjectMedia {
  id: string;
  project_id: string;
  file_path: string;
  file_type: MediaType;
  duration: number;
  order_index: number;
  thumbnail_url?: string;
  transition_out: string;
  transition_duration: number;
  effect: ClipEffect;
  filter: ClipFilter;
  text_overlay: TextOverlay | null;
  design_category: DesignCategory | null;
  design_label: string | null;
  created_at: string;
}

export interface BeforeAfterPair {
  id: string;
  project_id: string;
  before_media_id: string;
  after_media_id: string;
  order_index: number;
  room_label: string | null;
  created_at: string;
}

export interface FloorPlanPin {
  id: string;
  media_id: string;
  label: string;
  x_percent: number;
  y_percent: number;
  order_index: number;
  created_at: string;
}

export interface BrandSettings {
  studio_name?: string;
  studio_handle?: string;
  logo_path?: string;
  primary_color?: string;
  accent_color?: string;
}

export interface ProjectMetadata {
  is_design_project?: boolean;
  location?: string;
  square_footage?: number;
  year_completed?: number;
  client_quote?: string;
  client_name?: string;
}

export interface UserTemplate {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  config: UserTemplateConfig;
  thumbnail_url: string | null;
  use_count: number;
  created_at: string;
  updated_at: string;
}

export interface UserTemplateConfig {
  version: 1;
  name: string;
  baseSettings: {
    defaultDuration: number;
    defaultTransition: string;
    defaultTransitionDuration: number;
    defaultEffect: ClipEffect;
    defaultFilter: ClipFilter;
  };
  clipSettings: Array<{
    position: "first" | "middle" | "last" | number;
    duration?: number;
    transitionOut?: string;
    transitionDuration?: number;
    effect?: ClipEffect;
    filter?: ClipFilter;
    textOverlay?: TextOverlay;
  }>;
  musicMood?: string;
  outputPreset: {
    resolution: "1920x1080" | "1080x1920" | "1080x1080";
    fps: 24 | 30 | 60;
  };
}

export interface Music {
  id: string;
  title: string;
  artist: string | null;
  file_path: string;
  duration: number;
  mood: string | null;
  is_public: boolean;
}

export interface RenderJob {
  id: string;
  project_id: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TemplateConfig {
  id: Template;
  name: string;
  description: string;
  accent: string;
  defaultDuration: number;
  transition: string;
}

export interface InteriorTemplateRequires {
  minBeforeAfterPairs?: number;
  floorPlans?: number;
  siteVideos?: number;
  renders?: number;
  afterPhotos?: number;
  moodBoardImages?: number;
  materials?: number;
}

export interface InteriorTemplateConfig {
  id: string;
  name: string;
  description: string;
  accent: string;
  duration: number;
  category: "interior";
  requires: InteriorTemplateRequires;
}

export const TEMPLATES: TemplateConfig[] = [
  {
    id: "cinematic",
    name: "Cinematic",
    description: "Slow zooms and fade transitions. Widescreen drama.",
    accent: "from-amber-500 to-orange-600",
    defaultDuration: 4,
    transition: "fade",
  },
  {
    id: "travel",
    name: "Travel Diary",
    description: "Warm tones with wipe transitions. Perfect for journeys.",
    accent: "from-teal-500 to-emerald-600",
    defaultDuration: 3,
    transition: "slide",
  },
  {
    id: "wedding",
    name: "Wedding",
    description: "Soft cross-dissolves and gentle movement. Timeless.",
    accent: "from-rose-400 to-pink-500",
    defaultDuration: 4,
    transition: "dissolve",
  },
  {
    id: "birthday",
    name: "Celebration",
    description: "Upbeat cuts and playful zooms. Joyful energy.",
    accent: "from-purple-500 to-fuchsia-600",
    defaultDuration: 2.5,
    transition: "pop",
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Clean cuts, no effects. Let the footage speak.",
    accent: "from-slate-400 to-slate-600",
    defaultDuration: 3,
    transition: "cut",
  },
  {
    id: "vibrant",
    name: "Vibrant",
    description: "High contrast with beat-synced transitions.",
    accent: "from-red-500 to-yellow-500",
    defaultDuration: 2,
    transition: "zoom",
  },
];
