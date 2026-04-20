"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/lib/editor-store";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Play, Loader2 } from "lucide-react";

interface Props {
  onPreviewReady: (url: string) => void;
}

export function PreviewButton({ onPreviewReady }: Props) {
  const projectId = useEditorStore((s) => s.projectId);
  const items = useEditorStore((s) => s.items);
  const [loading, setLoading] = useState(false);

  const handlePreview = async () => {
    if (!projectId || items.length < 2) return;
    setLoading(true);
    try {
      const res = await fetch("/api/render/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Preview failed");
      }
      const { previewJobId } = await res.json();

      const supabase = createClient();
      const channel = supabase
        .channel(`preview-${previewJobId}`)
        .on("postgres_changes", {
          event: "UPDATE", schema: "public", table: "render_jobs",
          filter: `id=eq.${previewJobId}`,
        }, (payload) => {
          const job = payload.new as { status: string };
          if (job.status === "completed") {
            supabase.removeChannel(channel);
            fetch(`/api/render/${previewJobId}`)
              .then((r) => r.json())
              .then((data) => {
                setLoading(false);
                if (data.output_url) onPreviewReady(data.output_url);
              });
          } else if (job.status === "failed") {
            supabase.removeChannel(channel);
            setLoading(false);
            toast.error("Preview failed");
          }
        })
        .subscribe();

      // Polling fallback
      const poll = setInterval(async () => {
        const r = await fetch(`/api/render/${previewJobId}`);
        const data = await r.json();
        if (data.status === "completed") {
          clearInterval(poll);
          supabase.removeChannel(channel);
          setLoading(false);
          if (data.output_url) onPreviewReady(data.output_url);
        } else if (data.status === "failed") {
          clearInterval(poll);
          supabase.removeChannel(channel);
          setLoading(false);
          toast.error("Preview failed");
        }
      }, 3000);

    } catch (err) {
      setLoading(false);
      toast.error(err instanceof Error ? err.message : "Preview error");
    }
  };

  return (
    <Button variant="outline" size="sm" className="w-full" onClick={handlePreview} disabled={loading || items.length < 2}>
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
      {loading ? "Generating preview…" : "Quick Preview"}
    </Button>
  );
}
