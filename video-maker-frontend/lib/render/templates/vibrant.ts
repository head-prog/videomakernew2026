import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const vibrantTemplate: RenderTemplate = {
  id: "vibrant",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "zoom",
      transitionDuration: 0.3,
      kenBurns: false,
      musicVolume: 0.5,
      warmTone: false,
      saturationBoost: true,
      vignette: false,
      loopMusic: true,
    });
  },
};
