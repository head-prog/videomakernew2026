"use client";

import { useCallback, useRef } from "react";
import { useEditorStore } from "@/lib/editor-store";
import { DurationSlider } from "./duration-slider";
import { TransitionPicker } from "./transition-picker";
import { EffectPicker } from "./effect-picker";
import { FilterPicker } from "./filter-picker";
import { TextOverlayEditor } from "./text-overlay-editor";
import type { ClipEffect, ClipFilter, TextOverlay } from "@/types";
import { X } from "lucide-react";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">— {title}</p>
      {children}
    </div>
  );
}

export function ClipSettingsPanel() {
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const items = useEditorStore((s) => s.items);
  const projectId = useEditorStore((s) => s.projectId);
  const updateClipSettings = useEditorStore((s) => s.updateClipSettings);

  const debounceRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const clip = items.find((i) => i.id === selectedClipId);
  const clipIndex = items.findIndex((i) => i.id === selectedClipId);

  const persistToDb = useCallback((mediaItemId: string | undefined, field: string, settings: object) => {
    if (!projectId || !mediaItemId) return;
    const key = `${mediaItemId}-${field}`;
    clearTimeout(debounceRef.current[key]);
    debounceRef.current[key] = setTimeout(() => {
      fetch(`/api/projects/${projectId}/media/${mediaItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      }).catch(console.error);
    }, 300);
  }, [projectId]);

  const update = useCallback((field: string, value: unknown) => {
    if (!selectedClipId || !clip) return;
    const settings = { [field]: value };
    updateClipSettings(selectedClipId, settings as Parameters<typeof updateClipSettings>[1]);
    // filePath is the db id once uploaded — we need the db row id separately
    // For now we'll use filePath as db mediaId key (set during upload)
    persistToDb((clip as any).dbMediaId, field, settings);
  }, [selectedClipId, clip, updateClipSettings, persistToDb]);

  if (!selectedClipId || !clip) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
        <p className="text-sm">Select a clip to customize it</p>
        <p className="text-xs mt-1">Click any clip in the storyboard</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground">
          CLIP №{String(clipIndex + 1).padStart(2, "0")}
        </span>
        <button onClick={() => selectClip(null)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      <Section title="Duration">
        <DurationSlider value={clip.duration} onChange={(v) => update("duration", v)} />
      </Section>

      {clipIndex < items.length - 1 && (
        <Section title="Transition to next">
          <TransitionPicker
            value={clip.transition_out}
            duration={clip.transition_duration}
            onTransitionChange={(v) => update("transition_out", v)}
            onDurationChange={(v) => update("transition_duration", v)}
          />
        </Section>
      )}

      <Section title="Effect">
        <EffectPicker value={clip.effect} onChange={(v: ClipEffect) => update("effect", v)} />
      </Section>

      <Section title="Filter">
        <FilterPicker value={clip.filter} onChange={(v: ClipFilter) => update("filter", v)} />
      </Section>

      <Section title="Text">
        <TextOverlayEditor
          value={clip.text_overlay}
          onChange={(v: TextOverlay | null) => update("text_overlay", v)}
        />
      </Section>
    </div>
  );
}
