"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Film, Loader2, Check, Download } from "lucide-react";
import { useEditorStore } from "@/lib/editor-store";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type RenderState = "idle" | "uploading" | "rendering" | "done" | "error";

export function RenderButton() {
  const items = useEditorStore((s) => s.items);
  const projectId = useEditorStore((s) => s.projectId);
  const template = useEditorStore((s) => s.template);
  const musicId = useEditorStore((s) => s.musicId);

  const [state, setState] = useState<RenderState>("idle");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const canRender = items.length >= 2 && state === "idle" && !!projectId;

  const handleRender = async () => {
    if (!projectId) return;
    setState("uploading");
    setStatusText("Uploading your files…");
    setProgress(0);

    try {
      // 1. Get signed URLs for files that haven't been uploaded yet
      const toUpload = items.filter((i) => !i.uploaded && i.file);
      if (toUpload.length > 0) {
        const signRes = await fetch("/api/upload/sign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            files: toUpload.map((i) => ({ name: i.file!.name, size: i.file!.size, type: i.file!.type })),
          }),
        });
        if (!signRes.ok) throw new Error("Failed to get upload URLs");
        const { signedUrls } = await signRes.json();

        // 2. Upload each file directly to Supabase Storage
        for (let i = 0; i < signedUrls.length; i++) {
          const { signedUrl, path } = signedUrls[i];
          const file = toUpload[i].file!;
          const res = await fetch(signedUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
          if (!res.ok) throw new Error(`Upload failed for ${file.name}`);
          useEditorStore.getState().updateItem(toUpload[i].id, { uploaded: true, filePath: path });
          setProgress(Math.round(((i + 1) / signedUrls.length) * 40));
        }
      }

      // 3. Save media order
      const allItems = useEditorStore.getState().items;
      const mediaPayload = allItems.map((item, idx) => ({
        file_path: item.filePath || "",
        file_type: item.type,
        duration: item.duration,
        order_index: idx,
      })).filter((m) => m.file_path);

      const mediaRes = await fetch(`/api/projects/${projectId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: mediaPayload }),
      });
      if (!mediaRes.ok) throw new Error("Failed to save media order");

      setProgress(45);
      setState("rendering");
      setStatusText("Rendering your video…");

      // 4. Trigger render
      const renderRes = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!renderRes.ok) {
        const err = await renderRes.json();
        throw new Error(err.error || "Render failed to start");
      }
      const { jobId } = await renderRes.json();

      // 5. Subscribe to Realtime progress
      const supabase = createClient();
      const channel = supabase
        .channel(`render-${jobId}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "render_jobs", filter: `id=eq.${jobId}` },
          (payload) => {
            const job = payload.new as { status: string; progress: number; error_message: string | null };
            setProgress(45 + Math.round(job.progress * 0.55));

            if (job.status === "completed") {
              supabase.removeChannel(channel);
              // Fetch output URL
              fetch(`/api/render/${jobId}`)
                .then((r) => r.json())
                .then((data) => {
                  setDownloadUrl(data.output_url);
                  setState("done");
                  setStatusText("Your video is ready");
                  toast.success("Video rendered successfully!");
                });
            } else if (job.status === "failed") {
              supabase.removeChannel(channel);
              setState("error");
              toast.error(job.error_message || "Render failed");
            }
          }
        )
        .subscribe();

      // Polling fallback if Realtime doesn't connect
      const poll = setInterval(async () => {
        const r = await fetch(`/api/render/${jobId}`);
        if (!r.ok) return;
        const data = await r.json();
        if (data.status === "completed") {
          clearInterval(poll);
          supabase.removeChannel(channel);
          setDownloadUrl(data.output_url);
          setState("done");
          setStatusText("Your video is ready");
          toast.success("Video rendered successfully!");
        } else if (data.status === "failed") {
          clearInterval(poll);
          supabase.removeChannel(channel);
          setState("error");
          toast.error(data.error_message || "Render failed");
        } else if (data.status === "processing") {
          setProgress(45 + Math.round(data.progress * 0.55));
        }
      }, 5000);

    } catch (err) {
      setState("error");
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {(state === "idle" || state === "error") && (
          <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <Button size="lg" className="w-full" disabled={!canRender} onClick={handleRender}>
              <Film className="h-4 w-4" />
              {state === "error" ? "Retry Render" : "Render Video"}
            </Button>
            {items.length < 2 && (
              <p className="text-xs text-muted-foreground mt-2 text-center">Add at least 2 files to render</p>
            )}
          </motion.div>
        )}

        {(state === "uploading" || state === "rendering") && (
          <motion.div key="progress" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-3">
            <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 relative overflow-hidden">
              <div className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_0%,hsl(var(--primary)/0.1)_50%,transparent_100%)] bg-[length:200%_100%]" />
              <div className="relative flex items-center gap-3 mb-3">
                <Loader2 className="h-4 w-4 text-primary animate-spin" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{statusText}</p>
                  <p className="text-xs text-muted-foreground font-mono">{progress}%</p>
                </div>
              </div>
              <Progress value={progress} />
            </div>
            <p className="text-xs text-center text-muted-foreground">You can leave this page — we'll keep processing.</p>
          </motion.div>
        )}

        {state === "done" && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
            <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <Check className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-medium">Render complete</p>
                <p className="text-xs text-muted-foreground">Your video is ready to download</p>
              </div>
            </div>
            {downloadUrl && (
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer" download>
                <Button size="lg" className="w-full">
                  <Download className="h-4 w-4" />
                  Download Video
                </Button>
              </a>
            )}
            <Button variant="ghost" size="sm" className="w-full" onClick={() => { setState("idle"); setProgress(0); setDownloadUrl(null); }}>
              Render again
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
