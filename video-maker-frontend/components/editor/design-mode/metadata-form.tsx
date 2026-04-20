"use client";

import { useEffect, useRef } from "react";
import { MapPin, Square, Calendar, Quote, User } from "lucide-react";
import { useEditorStore } from "@/lib/editor-store";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

export function ProjectMetadataForm() {
  const projectId = useEditorStore((s) => s.projectId);
  const metadata = useEditorStore((s) => s.projectMetadata);
  const setProjectMetadata = useEditorStore((s) => s.setProjectMetadata);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = (key: string, value: string | number | undefined) => {
    const update = { [key]: value || undefined };
    setProjectMetadata(update);

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (!projectId) return;
      const supabase = createClient();
      await supabase
        .from("projects")
        .update({ project_metadata: { ...metadata, ...update, is_design_project: true } })
        .eq("id", projectId);
    }, 800);
  };

  return (
    <div className="space-y-3 p-4 rounded-lg border border-border">
      <h3 className="font-display text-lg">Project Details</h3>
      <p className="text-xs text-muted-foreground">
        Optional. Used for text overlays in the final video.
      </p>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <Input
            placeholder="Location (e.g. Austin, TX)"
            value={metadata.location ?? ""}
            onChange={(e) => handleChange("location", e.target.value)}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Square className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <Input
            type="number"
            placeholder="Square footage (e.g. 2400)"
            value={metadata.square_footage ?? ""}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange("square_footage", e.target.value ? Number(e.target.value) : undefined)}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <Input
            type="number"
            placeholder="Year completed (e.g. 2025)"
            value={metadata.year_completed ?? ""}
            onChange={(e) => handleChange("year_completed", e.target.value ? Number(e.target.value) : undefined)}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex items-start gap-2">
          <User className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-2" />
          <Input
            placeholder="Client name"
            value={metadata.client_name ?? ""}
            onChange={(e) => handleChange("client_name", e.target.value)}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex items-start gap-2">
          <Quote className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-2" />
          <Textarea
            placeholder="Client testimonial (optional)"
            value={metadata.client_quote ?? ""}
            onChange={(e) => handleChange("client_quote", e.target.value)}
            className="text-xs min-h-[60px] resize-none"
          />
        </div>
      </div>
    </div>
  );
}
