export interface TemplateItem {
  localPath: string;
  type: "image" | "video";
  duration: number;
  order: number;
}

export interface TemplateBuildInput {
  items: TemplateItem[];
  musicPath: string | null;
  output: string;
  resolution: { width: number; height: number };
  fps: number;
}

export interface TemplateBuildOutput {
  args: string[];
  totalDuration: number;
}

export interface RenderTemplate {
  id: string;
  build: (input: TemplateBuildInput) => TemplateBuildOutput;
}
