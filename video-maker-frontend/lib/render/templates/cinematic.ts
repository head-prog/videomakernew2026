import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const cinematicTemplate: RenderTemplate = {
  id: "cinematic",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "fade",
      transitionDuration: 0.6,
      kenBurns: true,
      musicVolume: 0.3,
      warmTone: true,
      saturationBoost: false,
      vignette: false,
      loopMusic: true,
    });
  },
};
