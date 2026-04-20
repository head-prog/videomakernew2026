"use client";

import { cn } from "@/lib/utils";

const TRANSITIONS = [
  { id: "fade", label: "Fade" },
  { id: "fadeblack", label: "Fade Black" },
  { id: "fadewhite", label: "Fade White" },
  { id: "dissolve", label: "Dissolve" },
  { id: "slideleft", label: "Slide Left" },
  { id: "slideright", label: "Slide Right" },
  { id: "slideup", label: "Slide Up" },
  { id: "slidedown", label: "Slide Down" },
  { id: "wipeleft", label: "Wipe Left" },
  { id: "wiperight", label: "Wipe Right" },
  { id: "wipeup", label: "Wipe Up" },
  { id: "wipedown", label: "Wipe Down" },
  { id: "circlecrop", label: "Circle" },
  { id: "rectcrop", label: "Rect" },
  { id: "radial", label: "Radial" },
  { id: "pixelize", label: "Pixelize" },
  { id: "smoothleft", label: "Smooth L" },
  { id: "smoothright", label: "Smooth R" },
  { id: "smoothup", label: "Smooth U" },
  { id: "smoothdown", label: "Smooth D" },
];

interface Props {
  value: string;
  duration: number;
  onTransitionChange: (v: string) => void;
  onDurationChange: (v: number) => void;
}

export function TransitionPicker({ value, duration, onTransitionChange, onDurationChange }: Props) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1">
        {TRANSITIONS.map((t) => (
          <button
            key={t.id}
            onClick={() => onTransitionChange(t.id)}
            className={cn(
              "text-[10px] px-1 py-1.5 rounded border transition-all text-center truncate",
              value === t.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Duration</span>
          <span className="font-mono text-foreground">{duration.toFixed(1)}s</span>
        </div>
        <input
          type="range" min={0.1} max={2} step={0.1} value={duration}
          onChange={(e) => onDurationChange(parseFloat(e.target.value))}
          className="w-full accent-primary cursor-pointer"
        />
      </div>
    </div>
  );
}
