"use client";

import { useState } from "react";
import type { TextOverlay, TextPosition, TextSize, FontFamily } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

const POSITIONS: TextPosition[] = ["top", "center", "bottom", "top-left", "bottom-right"];
const SIZES: TextSize[] = ["small", "medium", "large", "huge"];
const FONTS: { id: FontFamily; label: string }[] = [
  { id: "display", label: "Serif" },
  { id: "sans", label: "Sans" },
  { id: "mono", label: "Mono" },
];
const PRESET_COLORS = ["#FFFFFF", "#000000", "#F59E0B", "#EF4444", "#3B82F6", "#10B981"];

interface Props {
  value: TextOverlay | null;
  onChange: (v: TextOverlay | null) => void;
}

export function TextOverlayEditor({ value, onChange }: Props) {
  const [editing, setEditing] = useState(false);

  if (!value && !editing) {
    return (
      <Button variant="outline" size="sm" className="w-full" onClick={() => {
        setEditing(true);
        onChange({ text: "", position: "bottom", size: "medium", color: "#FFFFFF", fontFamily: "display", fadeIn: 0.3, fadeOut: 0.3 });
      }}>
        + Add Text Overlay
      </Button>
    );
  }

  const overlay = value ?? { text: "", position: "bottom" as TextPosition, size: "medium" as TextSize, color: "#FFFFFF", fontFamily: "display" as FontFamily, fadeIn: 0.3, fadeOut: 0.3 };

  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/60 bg-card/40">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Text Overlay</span>
        <button onClick={() => { onChange(null); setEditing(false); }} className="text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Text</Label>
        <Input
          value={overlay.text}
          onChange={(e) => onChange({ ...overlay, text: e.target.value.slice(0, 80) })}
          placeholder="Your text here…"
          className="h-8 text-sm"
        />
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Position</Label>
        <div className="flex flex-wrap gap-1">
          {POSITIONS.map((p) => (
            <button key={p} onClick={() => onChange({ ...overlay, position: p })}
              className={cn("text-[10px] px-2 py-1 rounded border transition-all",
                overlay.position === p ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
              )}>
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Size</Label>
          <div className="flex gap-1">
            {SIZES.map((s) => (
              <button key={s} onClick={() => onChange({ ...overlay, size: s })}
                className={cn("text-[10px] px-1.5 py-1 rounded border transition-all",
                  overlay.size === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                )}>
                {s[0].toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Font</Label>
          <div className="flex gap-1">
            {FONTS.map((f) => (
              <button key={f.id} onClick={() => onChange({ ...overlay, fontFamily: f.id })}
                className={cn("text-[10px] px-1.5 py-1 rounded border transition-all",
                  overlay.fontFamily === f.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                )}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Color</Label>
        <div className="flex gap-1.5 items-center">
          {PRESET_COLORS.map((c) => (
            <button key={c} onClick={() => onChange({ ...overlay, color: c })}
              style={{ background: c }}
              className={cn("w-6 h-6 rounded-full border-2 transition-all",
                overlay.color === c ? "border-primary scale-125" : "border-border"
              )} />
          ))}
          <input type="color" value={overlay.color}
            onChange={(e) => onChange({ ...overlay, color: e.target.value })}
            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent" />
        </div>
      </div>
    </div>
  );
}
