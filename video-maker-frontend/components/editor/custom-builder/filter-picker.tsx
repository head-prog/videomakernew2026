"use client";

import type { ClipFilter } from "@/types";
import { cn } from "@/lib/utils";

const FILTERS: { id: ClipFilter; label: string; bg: string }[] = [
  { id: "none", label: "None", bg: "bg-muted" },
  { id: "warm", label: "Warm", bg: "bg-gradient-to-br from-orange-400 to-amber-600" },
  { id: "cool", label: "Cool", bg: "bg-gradient-to-br from-blue-400 to-cyan-600" },
  { id: "vintage", label: "Vintage", bg: "bg-gradient-to-br from-yellow-700 to-amber-900" },
  { id: "bw", label: "B&W", bg: "bg-gradient-to-br from-gray-300 to-gray-700" },
  { id: "vivid", label: "Vivid", bg: "bg-gradient-to-br from-pink-500 to-purple-600" },
  { id: "fade", label: "Fade", bg: "bg-gradient-to-br from-slate-300 to-slate-500" },
];

interface Props { value: ClipFilter; onChange: (v: ClipFilter) => void; }

export function FilterPicker({ value, onChange }: Props) {
  return (
    <div className="flex gap-2 flex-wrap">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          onClick={() => onChange(f.id)}
          className={cn("flex flex-col items-center gap-1 group")}
        >
          <div className={cn("w-10 h-10 rounded-md border-2 transition-all", f.bg,
            value === f.id ? "border-primary scale-110" : "border-transparent"
          )} />
          <span className={cn("text-[10px]", value === f.id ? "text-primary" : "text-muted-foreground")}>
            {f.label}
          </span>
        </button>
      ))}
    </div>
  );
}
