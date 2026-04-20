"use client";

import { useRef } from "react";
import { X, MapPin } from "lucide-react";
import { useEditorStore } from "@/lib/editor-store";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { FloorPlanPin } from "@/types";

export function FloorPlanPins() {
  const items = useEditorStore((s) => s.items);
  const floorPlanPins = useEditorStore((s) => s.floorPlanPins);
  const projectId = useEditorStore((s) => s.projectId);
  const addPin = useEditorStore((s) => s.addPin);
  const removePin = useEditorStore((s) => s.removePin);
  const updatePin = useEditorStore((s) => s.updatePin);
  const imgRef = useRef<HTMLImageElement>(null);

  const floorPlan = items.find((m) => m.design_category === "floor_plan");

  if (!floorPlan) return null;

  const handleClickAddPin = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imgRef.current || !projectId) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    const localId = crypto.randomUUID();
    const newPin: FloorPlanPin = {
      id: localId,
      media_id: floorPlan.id,
      label: `Room ${floorPlanPins.length + 1}`,
      x_percent: Math.round(x * 10) / 10,
      y_percent: Math.round(y * 10) / 10,
      order_index: floorPlanPins.length,
      created_at: new Date().toISOString(),
    };

    addPin(newPin);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("floor_plan_pins")
      .insert({
        media_id: floorPlan.filePath ? floorPlan.id : floorPlan.id,
        label: newPin.label,
        x_percent: newPin.x_percent,
        y_percent: newPin.y_percent,
        order_index: newPin.order_index,
      })
      .select()
      .single();

    if (error) {
      toast.error("Failed to save pin");
      removePin(localId);
    } else if (data) {
      removePin(localId);
      addPin(data as FloorPlanPin);
    }
  };

  const handleRemovePin = async (pinId: string) => {
    removePin(pinId);
    const supabase = createClient();
    await supabase.from("floor_plan_pins").delete().eq("id", pinId);
  };

  const handleUpdateLabel = async (pinId: string, label: string) => {
    updatePin(pinId, { label });
    const supabase = createClient();
    await supabase.from("floor_plan_pins").update({ label }).eq("id", pinId);
  };

  return (
    <div className="space-y-4 p-4 rounded-lg border border-border">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-primary" />
        <h3 className="font-display text-lg">Tag Rooms on Floor Plan</h3>
      </div>
      <p className="text-xs text-muted-foreground">
        Click on the floor plan to add room pins. The video will zoom to each one.
      </p>

      <div
        className="relative cursor-crosshair rounded-lg overflow-hidden border border-border"
        onClick={handleClickAddPin}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={floorPlan.previewUrl}
          alt="Floor plan"
          className="w-full select-none"
          draggable={false}
        />
        {floorPlanPins.map((pin, i) => (
          <div
            key={pin.id}
            className="absolute w-6 h-6 -ml-3 -mt-3 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shadow-lg pointer-events-none"
            style={{ left: `${pin.x_percent}%`, top: `${pin.y_percent}%` }}
          >
            {i + 1}
          </div>
        ))}
      </div>

      {floorPlanPins.length > 0 && (
        <ul className="space-y-2">
          {floorPlanPins.map((pin, i) => (
            <li key={pin.id} className="flex items-center gap-2">
              <span className="w-6 h-6 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                {i + 1}
              </span>
              <Input
                value={pin.label}
                onChange={(e) => handleUpdateLabel(pin.id, e.target.value)}
                placeholder="Kitchen"
                className="flex-1 h-8 text-xs"
              />
              <button
                onClick={() => handleRemovePin(pin.id)}
                className="text-muted-foreground hover:text-destructive transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {floorPlanPins.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">
          Click anywhere on the floor plan to add a room pin.
        </p>
      )}
    </div>
  );
}
