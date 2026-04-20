"use client";

import { useState } from "react";
import { TEMPLATES } from "@/types";
import { INTERIOR_TEMPLATES } from "@/lib/interior-templates";
import { useEditorStore } from "@/lib/editor-store";
import { cn } from "@/lib/utils";
import { Check, Lock } from "lucide-react";

type TabValue = "all" | "general" | "interior";

export function TemplateSelector() {
  const template = useEditorStore((s) => s.template);
  const setTemplate = useEditorStore((s) => s.setTemplate);
  const [tab, setTab] = useState<TabValue>("all");

  const generalTemplates = TEMPLATES.map((t) => ({ ...t, category: "general" as const }));
  const interiorTemplates = INTERIOR_TEMPLATES;

  const visible =
    tab === "all"
      ? [...generalTemplates, ...interiorTemplates]
      : tab === "general"
      ? generalTemplates
      : interiorTemplates;

  return (
    <div className="space-y-3">
      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-lg bg-secondary/50">
        {(["all", "general", "interior"] as TabValue[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 py-1.5 text-xs rounded-md font-medium transition-all",
              tab === t
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t === "all" ? "All" : t === "general" ? "General" : "Interior"}
          </button>
        ))}
      </div>

      {/* Template list */}
      <div className="space-y-2">
        {visible.map((t) => {
          const isActive = template === t.id;
          const isInterior = t.category === "interior";

          return (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id as Parameters<typeof setTemplate>[0])}
              className={cn(
                "w-full text-left p-3 rounded-lg border transition-all group relative overflow-hidden",
                isActive
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40 hover:bg-secondary/30"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded shrink-0 bg-gradient-to-br", t.accent)} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{t.name}</p>
                    {isActive && <Check className="h-3 w-3 text-primary" />}
                    {isInterior && !isActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-mono uppercase tracking-wider">
                        9:16
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{t.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
