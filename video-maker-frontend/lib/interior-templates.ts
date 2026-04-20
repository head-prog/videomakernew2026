import type { InteriorTemplateConfig } from "@/types";

export const INTERIOR_TEMPLATES: InteriorTemplateConfig[] = [
  {
    id: "before_after_reveal",
    name: "Before / After Reveal",
    description: "Split-screen wipe reveals of transformations. Dramatic side-by-side impact.",
    accent: "from-stone-500 to-amber-700",
    duration: 15,
    category: "interior",
    requires: { minBeforeAfterPairs: 2 },
  },
  {
    id: "room_walkthrough",
    name: "Room Walkthrough",
    description: "Floor plan zoom into site video tour. Guide viewers through each space.",
    accent: "from-slate-500 to-blue-700",
    duration: 25,
    category: "interior",
    requires: { floorPlans: 1, siteVideos: 1 },
  },
  {
    id: "design_process",
    name: "Design Process",
    description: "Concept → 3D render → finished space. Show your creative journey.",
    accent: "from-violet-600 to-indigo-700",
    duration: 35,
    category: "interior",
    requires: { renders: 1, afterPhotos: 1 },
  },
  {
    id: "mood_to_reality",
    name: "Mood to Reality",
    description: "References transform into built spaces. Inspiration meets execution.",
    accent: "from-rose-600 to-orange-600",
    duration: 20,
    category: "interior",
    requires: { moodBoardImages: 3, afterPhotos: 3 },
  },
  {
    id: "material_showcase",
    name: "Material Showcase",
    description: "Close-ups with elegant text labels. Let your material palette shine.",
    accent: "from-neutral-500 to-stone-700",
    duration: 18,
    category: "interior",
    requires: { materials: 3 },
  },
  {
    id: "full_project_reel",
    name: "Full Project Reel",
    description: "Complete showcase of your project. The full story, beautifully told.",
    accent: "from-emerald-600 to-teal-700",
    duration: 55,
    category: "interior",
    requires: { siteVideos: 1, afterPhotos: 2 },
  },
];

export const INTERIOR_TEMPLATE_IDS = INTERIOR_TEMPLATES.map((t) => t.id);

export function isInteriorTemplate(templateId: string): boolean {
  return INTERIOR_TEMPLATE_IDS.includes(templateId);
}

export function getInteriorTemplate(id: string): InteriorTemplateConfig | undefined {
  return INTERIOR_TEMPLATES.find((t) => t.id === id);
}

export function checkTemplateRequirements(
  templateId: string,
  mediaCounts: {
    beforePhotos: number;
    afterPhotos: number;
    floorPlans: number;
    siteVideos: number;
    renders: number;
    moodBoardImages: number;
    materials: number;
    pairs: number;
  }
): { met: boolean; missing: string[] } {
  const tmpl = getInteriorTemplate(templateId);
  if (!tmpl) return { met: true, missing: [] };

  const { requires } = tmpl;
  const missing: string[] = [];

  if (requires.minBeforeAfterPairs && mediaCounts.pairs < requires.minBeforeAfterPairs)
    missing.push(`${requires.minBeforeAfterPairs} before/after pairs`);
  if (requires.floorPlans && mediaCounts.floorPlans < requires.floorPlans)
    missing.push(`${requires.floorPlans} floor plan`);
  if (requires.siteVideos && mediaCounts.siteVideos < requires.siteVideos)
    missing.push(`${requires.siteVideos} site video`);
  if (requires.renders && mediaCounts.renders < requires.renders)
    missing.push(`${requires.renders} 3D render`);
  if (requires.afterPhotos && mediaCounts.afterPhotos < requires.afterPhotos)
    missing.push(`${requires.afterPhotos} after photo${requires.afterPhotos > 1 ? "s" : ""}`);
  if (requires.moodBoardImages && mediaCounts.moodBoardImages < requires.moodBoardImages)
    missing.push(`${requires.moodBoardImages} mood board images`);
  if (requires.materials && mediaCounts.materials < requires.materials)
    missing.push(`${requires.materials} material photos`);

  return { met: missing.length === 0, missing };
}
