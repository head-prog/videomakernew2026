"use client";

import type { ClipEffect } from "@/types";
import { cn } from "@/lib/utils";

const EFFECTS: { id: ClipEffect; label: string }[] = [
  { id: "none", label: "None" },
  { id: "zoom-in", label: "Zoom In" },
  { id: "zoom-out", label: "Zoom Out" },
  { id: "pan-left", label: "Pan Left" },
  { id: "pan-right", label: "Pan Right" },
  { id: "ken-burns", label: "Ken Burns" },
];

interface Props { value: ClipEffect; onChange: (v: ClipEffect) => void; }

export function EffectPicker({ value, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {EFFECTS.map((e) => (
        <button
          key={e.id}
          onClick={() => onChange(e.id)}
          className={cn(
            "text-xs py-2 px-3 rounded border transition-all text-left",
            value === e.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"
          )}
        >
          {e.label}
        </button>
      ))}
    </div>
  );
}
