"use client";

import { useState } from "react";
import { ArrowRight, X, Shuffle, Plus } from "lucide-react";
import { useEditorStore } from "@/lib/editor-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { BeforeAfterPair } from "@/types";

export function PairingPanel() {
  const items = useEditorStore((s) => s.items);
  const pairs = useEditorStore((s) => s.pairs);
  const projectId = useEditorStore((s) => s.projectId);
  const addPair = useEditorStore((s) => s.addPair);
  const removePair = useEditorStore((s) => s.removePair);
  const setPairs = useEditorStore((s) => s.setPairs);

  const [pendingBefore, setPendingBefore] = useState<string | null>(null);
  const [roomLabel, setRoomLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const beforePhotos = items.filter((m) => m.design_category === "before_photo");
  const afterPhotos = items.filter((m) => m.design_category === "after_photo");

  const pairedBeforeIds = new Set(pairs.map((p) => p.before_media_id));
  const pairedAfterIds = new Set(pairs.map((p) => p.after_media_id));

  const handleAfterClick = async (afterId: string) => {
    if (!pendingBefore || !projectId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("before_after_pairs")
        .insert({
          project_id: projectId,
          before_media_id: pendingBefore,
          after_media_id: afterId,
          room_label: roomLabel || null,
          order_index: pairs.length,
        })
        .select()
        .single();
      if (error) throw error;
      addPair(data as BeforeAfterPair);
      setPendingBefore(null);
      setRoomLabel("");
      toast.success("Pair created");
    } catch {
      toast.error("Failed to create pair");
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePair = async (pairId: string) => {
    if (!projectId) return;
    removePair(pairId);
    const supabase = createClient();
    await supabase.from("before_after_pairs").delete().eq("id", pairId);
  };

  const handleAutoPair = async () => {
    if (!projectId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/pairs/auto`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auto-pair failed");
      setPairs(data.pairs);
      toast.success(`Created ${data.pairs.length} pair${data.pairs.length !== 1 ? "s" : ""}`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Auto-pair failed");
    } finally {
      setSaving(false);
    }
  };

  const getPairDetail = (pair: BeforeAfterPair) => {
    const before = items.find((i) => i.id === pair.before_media_id);
    const after = items.find((i) => i.id === pair.after_media_id);
    return { before, after };
  };

  if (beforePhotos.length === 0 && afterPhotos.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-dashed border-border text-center text-sm text-muted-foreground">
        Categorize clips as "Before" or "After" to enable pairing.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 rounded-lg border border-border">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg">Before / After Pairs</h3>
        <Button variant="outline" size="sm" onClick={handleAutoPair} disabled={saving}>
          <Shuffle className="h-3.5 w-3.5 mr-1.5" />
          Auto-pair
        </Button>
      </div>

      {/* Existing pairs */}
      {pairs.length > 0 && (
        <div className="space-y-2">
          {pairs.map((pair) => {
            const { before, after } = getPairDetail(pair);
            return (
              <div key={pair.id} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/30">
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  {before ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={before.previewUrl} alt="" className="w-10 h-10 rounded object-cover shrink-0 border border-orange-500/50" />
                  ) : (
                    <div className="w-10 h-10 rounded bg-orange-500/20 shrink-0" />
                  )}
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  {after ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={after.previewUrl} alt="" className="w-10 h-10 rounded object-cover shrink-0 border border-emerald-500/50" />
                  ) : (
                    <div className="w-10 h-10 rounded bg-emerald-500/20 shrink-0" />
                  )}
                  {pair.room_label && (
                    <span className="text-xs text-muted-foreground truncate">{pair.room_label}</span>
                  )}
                </div>
                <button
                  onClick={() => handleRemovePair(pair.id)}
                  className="text-muted-foreground hover:text-destructive transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create new pair */}
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">
          {pendingBefore ? "Now pick the After photo" : "Pick a Before photo to start pairing"}
        </p>

        {pendingBefore && (
          <Input
            placeholder="Room label (e.g. Kitchen)"
            value={roomLabel}
            onChange={(e) => setRoomLabel(e.target.value)}
            className="h-8 text-xs"
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          {/* Before column */}
          <div className="space-y-1">
            <p className="text-[10px] text-orange-400 uppercase tracking-wider font-medium">Before</p>
            <div className="space-y-1">
              {beforePhotos.map((photo) => {
                const isPaired = pairedBeforeIds.has(photo.id);
                const isSelected = pendingBefore === photo.id;
                return (
                  <button
                    key={photo.id}
                    onClick={() => !isPaired && setPendingBefore(isSelected ? null : photo.id)}
                    disabled={isPaired || saving}
                    className={cn(
                      "w-full flex items-center gap-2 p-1.5 rounded-lg border transition-all text-left",
                      isPaired ? "opacity-40 cursor-not-allowed border-border" :
                      isSelected ? "border-orange-500 bg-orange-500/10" :
                      "border-border hover:border-orange-500/50 cursor-pointer"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.previewUrl} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
                    <span className="text-xs text-muted-foreground truncate">
                      {isPaired ? "Paired" : isSelected ? "Selected" : "Pick"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* After column */}
          <div className="space-y-1">
            <p className="text-[10px] text-emerald-400 uppercase tracking-wider font-medium">After</p>
            <div className="space-y-1">
              {afterPhotos.map((photo) => {
                const isPaired = pairedAfterIds.has(photo.id);
                return (
                  <button
                    key={photo.id}
                    onClick={() => !isPaired && pendingBefore && handleAfterClick(photo.id)}
                    disabled={isPaired || !pendingBefore || saving}
                    className={cn(
                      "w-full flex items-center gap-2 p-1.5 rounded-lg border transition-all text-left",
                      isPaired ? "opacity-40 cursor-not-allowed border-border" :
                      !pendingBefore ? "opacity-60 cursor-not-allowed border-border" :
                      "border-border hover:border-emerald-500/50 cursor-pointer"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.previewUrl} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
                    <span className="text-xs text-muted-foreground truncate">
                      {isPaired ? "Paired" : "Pick"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {pairs.length} / {Math.min(beforePhotos.length, afterPhotos.length)} pairs created
      </p>
    </div>
  );
}
