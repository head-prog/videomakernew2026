"use client";

import { useEditorStore } from "@/lib/editor-store";
import { cn } from "@/lib/utils";

export function ModeSwitcher() {
  const mode = useEditorStore((s) => s.mode);
  const setMode = useEditorStore((s) => s.setMode);

  return (
    <div className="flex rounded-lg border border-border overflow-hidden text-xs uppercase tracking-widest">
      {(["preset", "custom"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setMode(m)}
          className={cn(
            "flex-1 py-2 px-3 transition-colors",
            mode === m ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {m}
        </button>
      ))}
    </div>
  );
}
