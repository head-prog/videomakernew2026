"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { TEMPLATES, type Template } from "@/types";
import { INTERIOR_TEMPLATES } from "@/lib/interior-templates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Loader2 } from "lucide-react";

type TabValue = "general" | "interior";

export default function NewProjectPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<string>("cinematic");
  const [tab, setTab] = useState<TabValue>("general");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) {
      toast.error("Give your project a name");
      return;
    }

    setCreating(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      toast.error("Please sign in");
      setCreating(false);
      return;
    }

    const isDesign = INTERIOR_TEMPLATES.some((t) => t.id === template);

    const { data, error } = await supabase
      .from("projects")
      .insert({
        user_id: user.id,
        title: title.trim(),
        template,
        status: "draft",
        project_metadata: isDesign ? { is_design_project: true } : {},
      })
      .select()
      .single();

    setCreating(false);

    if (error || !data) {
      toast.error("Could not create project");
      return;
    }

    router.push(`/projects/${data.id}`);
  };

  const generalTemplates = TEMPLATES.map((t) => ({ ...t, category: "general" as const }));
  const interiorTemplates = INTERIOR_TEMPLATES;
  const visibleTemplates = tab === "general" ? generalTemplates : interiorTemplates;

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <header className="mb-10">
        <p className="text-xs uppercase tracking-widest text-primary mb-3">— New Project</p>
        <h1 className="font-display text-5xl md:text-6xl leading-[0.95] tracking-tight">
          Set the <span className="italic">scene.</span>
        </h1>
        <p className="text-muted-foreground mt-3 max-w-xl">
          Give your project a name and pick a visual style. You can change either anytime.
        </p>
      </header>

      <div className="space-y-10">
        <div className="max-w-xl space-y-2">
          <Label htmlFor="title">Project Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Living Room Refresh — Thornton Residence"
            className="text-lg h-14"
            autoFocus
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <Label>Template</Label>
            {/* Category tabs */}
            <div className="flex gap-1 p-1 rounded-lg bg-secondary/50">
              {(["general", "interior"] as TabValue[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "px-4 py-1.5 text-xs rounded-md font-medium transition-all",
                    tab === t
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t === "general" ? "General" : "Interior Design"}
                </button>
              ))}
            </div>
          </div>

          {tab === "interior" && (
            <p className="text-xs text-muted-foreground mb-4">
              Interior templates produce 9:16 vertical video — optimised for Instagram Reels & TikTok.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleTemplates.map((t, i) => {
              const isActive = template === t.id;
              return (
                <motion.button
                  key={t.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.05 }}
                  onClick={() => setTemplate(t.id)}
                  className={cn(
                    "group relative aspect-[4/5] rounded-lg overflow-hidden text-left border-2 transition-all",
                    isActive
                      ? "border-primary shadow-[0_0_30px_hsl(var(--primary)/0.2)]"
                      : "border-border hover:border-primary/40"
                  )}
                >
                  <div className={cn("absolute inset-0 bg-gradient-to-br", t.accent)} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                  {isActive && (
                    <div className="absolute top-3 right-3 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
                      <Check className="h-4 w-4" />
                    </div>
                  )}

                  <div className="absolute top-3 left-3 font-mono text-xs uppercase tracking-widest text-white/80">
                    №{String(i + 1).padStart(2, "0")}
                  </div>

                  {tab === "interior" && (
                    <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/50 text-white/80 text-[10px] font-mono uppercase tracking-wider">
                      9:16
                    </div>
                  )}

                  <div className="absolute bottom-4 left-4 right-4">
                    <h3 className="font-display text-2xl text-white mb-1">{t.name}</h3>
                    <p className="text-xs text-white/70 leading-snug">{t.description}</p>
                    {"duration" in t && (
                      <p className="text-[10px] text-white/50 mt-1 font-mono">~{t.duration}s</p>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-6 border-t border-border/40">
          <Button variant="ghost" onClick={() => router.push("/projects")}>
            Cancel
          </Button>
          <Button size="lg" onClick={handleCreate} disabled={creating}>
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Continue to Editor
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
