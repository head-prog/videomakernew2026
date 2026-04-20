import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const minimalTemplate: RenderTemplate = {
  id: "minimal",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "cut",
      transitionDuration: 0,
      kenBurns: false,
      musicVolume: 0.4,
      warmTone: false,
      saturationBoost: false,
      vignette: false,
      loopMusic: true,
    });
  },
};
