import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const travelTemplate: RenderTemplate = {
  id: "travel",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "slide",
      transitionDuration: 0.4,
      kenBurns: true,
      musicVolume: 0.4,
      warmTone: false,
      saturationBoost: false,
      vignette: false,
      loopMusic: true,
    });
  },
};
