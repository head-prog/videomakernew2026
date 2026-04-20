import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const weddingTemplate: RenderTemplate = {
  id: "wedding",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "dissolve",
      transitionDuration: 0.8,
      kenBurns: true,
      musicVolume: 0.35,
      warmTone: true,
      saturationBoost: false,
      vignette: false,
      loopMusic: true,
    });
  },
};
