import type { RenderTemplate, TemplateBuildInput, TemplateBuildOutput } from "./types";
import { buildTemplate } from "./base";

export const birthdayTemplate: RenderTemplate = {
  id: "birthday",
  build(input: TemplateBuildInput): TemplateBuildOutput {
    return buildTemplate(input, {
      transitionName: "pop",
      transitionDuration: 0.3,
      kenBurns: false,
      musicVolume: 0.5,
      warmTone: false,
      saturationBoost: false,
      vignette: false,
      loopMusic: true,
    });
  },
};
