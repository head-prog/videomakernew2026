import type { InteriorRenderContext } from "./types";
import { buildMaterialShowcase } from "./material-showcase";
import { buildBeforeAfterReveal } from "./before-after-reveal";
import { buildDesignProcess } from "./design-process";
import { buildMoodToReality } from "./mood-to-reality";
import { buildRoomWalkthrough } from "./room-walkthrough";
import { buildFullProjectReel } from "./full-project-reel";

export { loadInteriorContext } from "./context";
export type { InteriorRenderContext } from "./types";

export async function buildInteriorTemplate(
  templateId: string,
  ctx: InteriorRenderContext,
  workDir: string
): Promise<{ args: string[]; totalDuration: number }> {
  switch (templateId) {
    case "material_showcase":
      return buildMaterialShowcase(ctx, workDir);
    case "before_after_reveal":
      return buildBeforeAfterReveal(ctx, workDir);
    case "design_process":
      return buildDesignProcess(ctx, workDir);
    case "mood_to_reality":
      return buildMoodToReality(ctx, workDir);
    case "room_walkthrough":
      return buildRoomWalkthrough(ctx, workDir);
    case "full_project_reel":
      return buildFullProjectReel(ctx, workDir);
    default:
      // Unknown interior template — fall back to full_project_reel
      return buildFullProjectReel(ctx, workDir);
  }
}
