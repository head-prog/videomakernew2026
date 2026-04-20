"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "@/lib/editor-store";
import { UploadZone } from "@/components/editor/upload-zone";
import { MediaGrid } from "@/components/editor/media-grid";
import { TemplateSelector } from "@/components/editor/template-selector";
import { MusicPicker } from "@/components/editor/music-picker";
import { RenderButton } from "@/components/editor/render-button";
import { ProjectTitle } from "@/components/editor/project-title";
import { ModeSwitcher } from "@/components/editor/mode-switcher";
import { ClipSettingsPanel } from "@/components/editor/custom-builder/clip-settings-panel";
import { SaveAsTemplate } from "@/components/editor/custom-builder/save-as-template";
import { PreviewButton } from "@/components/editor/preview/preview-button";
import { PairingPanel } from "@/components/editor/design-mode/pairing-panel";
import { FloorPlanPins } from "@/components/editor/design-mode/floor-plan-pins";
import { ProjectMetadataForm } from "@/components/editor/design-mode/metadata-form";
import { useParams } from "next/navigation";
import { Film, Clock, Layers, Sofa } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { isInteriorTemplate, getInteriorTemplate } from "@/lib/interior-templates";
import { createClient } from "@/lib/supabase/client";

export default function EditorPage() {
  const params = useParams();
  const setProjectId = useEditorStore((s) => s.setProjectId);
  const setTitle = useEditorStore((s) => s.setTitle);
  const setTemplate = useEditorStore((s) => s.setTemplate);
  const items = useEditorStore((s) => s.items);
  const mode = useEditorStore((s) => s.mode);
  const template = useEditorStore((s) => s.template);
  const setPairs = useEditorStore((s) => s.setPairs);
  const setFloorPlanPins = useEditorStore((s) => s.setFloorPlanPins);
  const setProjectMetadata = useEditorStore((s) => s.setProjectMetadata);
  const reset = useEditorStore((s) => s.reset);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const isDesign = isInteriorTemplate(template);
  const interiorTmpl = isDesign ? getInteriorTemplate(template) : null;

  useEffect(() => {
    const id = params.id;
    if (!id || typeof id !== "string") return;
    setProjectId(id);

    // Load project metadata + design data
    (async () => {
      const supabase = createClient();
      const { data: project } = await supabase
        .from("projects")
        .select("title, template, project_metadata")
        .eq("id", id)
        .single();

      if (project) {
        setTitle(project.title);
        setTemplate(project.template);
        if (project.project_metadata) setProjectMetadata(project.project_metadata);
      }

      // Load pairs + pins for design projects
      if (project && isInteriorTemplate(project.template)) {
        const [pairsRes, pinsRes] = await Promise.all([
          supabase.from("before_after_pairs").select("*").eq("project_id", id).order("order_index"),
          supabase.from("floor_plan_pins").select("*").order("order_index"),
        ]);
        if (pairsRes.data) setPairs(pairsRes.data);
        if (pinsRes.data) setFloorPlanPins(pinsRes.data);
      }
    })();

    return () => reset();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const totalDuration = items.reduce((acc, item) => acc + item.duration, 0);

  return (
    <div className="grid lg:grid-cols-[1fr_360px] min-h-full">
      {/* Main canvas */}
      <div className="p-6 md:p-10 space-y-8 overflow-y-auto">
        <header>
          <p className="text-xs uppercase tracking-widest text-primary mb-3">— Editor</p>
          <ProjectTitle />
          <div className="mt-6 flex items-center gap-6 text-sm flex-wrap">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Layers className="h-4 w-4" strokeWidth={1.5} />
              <span className="font-mono">{items.length} {items.length === 1 ? "clip" : "clips"}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4" strokeWidth={1.5} />
              <span className="font-mono">{formatDuration(totalDuration)}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Film className="h-4 w-4" strokeWidth={1.5} />
              <span className="font-mono">
                {isDesign ? "1080 × 1920 · 30fps · 9:16" : "1920 × 1080 · 30fps"}
              </span>
            </div>
            {isDesign && interiorTmpl && (
              <div className="flex items-center gap-2 text-primary">
                <Sofa className="h-4 w-4" strokeWidth={1.5} />
                <span className="font-mono text-xs uppercase tracking-wider">{interiorTmpl.name}</span>
              </div>
            )}
          </div>
        </header>

        <UploadZone />

        {items.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl">Your storyboard</h2>
                <p className="text-sm text-muted-foreground">
                  {isDesign
                    ? "Tap a clip to categorize · Drag to reorder"
                    : mode === "custom"
                    ? "Click a clip to customize · Drag to reorder"
                    : "Drag to reorder · Hover to remove"}
                </p>
              </div>
            </div>
            <MediaGrid />
          </section>
        )}

        {/* Design mode sections — only for interior templates */}
        {isDesign && items.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Sofa className="h-4 w-4 text-primary" strokeWidth={1.5} />
              <h2 className="font-display text-xl">Design Mode</h2>
            </div>

            {(template === "before_after_reveal") && (
              <PairingPanel />
            )}

            <FloorPlanPins />

            <ProjectMetadataForm />
          </section>
        )}

        {previewUrl && (
          <section>
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">— Preview</p>
            <video src={previewUrl} controls className="w-full rounded-lg border border-border" />
            <p className="text-xs text-muted-foreground mt-2">
              {isDesign ? "Low-res preview." : "Low-res 10s preview."} Final render will be full quality.
            </p>
          </section>
        )}
      </div>

      {/* Right sidebar */}
      <aside className="lg:border-l border-border/40 bg-card/30 backdrop-blur-sm lg:sticky lg:top-0 lg:h-screen overflow-y-auto">
        <div className="p-6 space-y-6">
          {/* Mode switcher — only for general templates */}
          {!isDesign && (
            <div>
              <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-3">— Mode</h3>
              <ModeSwitcher />
            </div>
          )}

          <div>
            <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-4">— Template</h3>
            <TemplateSelector />
          </div>

          {/* Clip settings — only for general custom mode */}
          {!isDesign && mode === "custom" && (
            <div>
              <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-4">— Clip Settings</h3>
              <ClipSettingsPanel />
            </div>
          )}

          <div>
            <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-4">— Background Music</h3>
            <MusicPicker />
          </div>

          {!isDesign && mode === "custom" && (
            <div>
              <SaveAsTemplate />
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-border/40">
            <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-4">— Export</h3>
            {!isDesign && (
              <PreviewButton onPreviewReady={(url) => setPreviewUrl(url)} />
            )}
            <RenderButton />
          </div>
        </div>
      </aside>
    </div>
  );
}
