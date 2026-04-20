import type { RenderTemplate } from "./types";
import { cinematicTemplate } from "./cinematic";
import { travelTemplate } from "./travel";
import { weddingTemplate } from "./wedding";
import { birthdayTemplate } from "./birthday";
import { minimalTemplate } from "./minimal";
import { vibrantTemplate } from "./vibrant";

const registry: Record<string, RenderTemplate> = {
  cinematic: cinematicTemplate,
  travel: travelTemplate,
  wedding: weddingTemplate,
  birthday: birthdayTemplate,
  minimal: minimalTemplate,
  vibrant: vibrantTemplate,
};

export function getTemplate(id: string): RenderTemplate {
  return registry[id] ?? cinematicTemplate;
}

export type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput, TemplateItem } from "./types";
