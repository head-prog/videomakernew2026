"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { UploadCloud, ImageIcon, Film } from "lucide-react";
import { toast } from "sonner";
import { useEditorStore, type MediaItem } from "@/lib/editor-store";
import { cn } from "@/lib/utils";

export function UploadZone() {
  const addItems = useEditorStore((s) => s.addItems);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;

      const newItems: MediaItem[] = acceptedFiles.map((file) => {
        const isImage = file.type.startsWith("image/");
        return {
          id: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
          type: isImage ? "image" : "video",
          duration: isImage ? 3 : 0,
          uploaded: false,
          uploading: false,
          progress: 0,
          transition_out: "fade",
          transition_duration: 0.5,
          effect: "none" as const,
          filter: "none" as const,
          text_overlay: null,
          design_category: null,
          design_label: null,
        };
      });

      addItems(newItems);
      toast.success(`Added ${acceptedFiles.length} file${acceptedFiles.length > 1 ? "s" : ""}`);
    },
    [addItems]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpg", ".jpeg", ".png", ".webp", ".heic"],
      "video/*": [".mp4", ".mov", ".webm", ".avi"],
    },
    maxSize: 500 * 1024 * 1024, // 500MB
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all group overflow-hidden",
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/50 hover:bg-secondary/20"
      )}
    >
      <input {...getInputProps()} />
      
      {/* Animated corner frames */}
      <div className="absolute top-4 left-4 w-6 h-6 border-l-2 border-t-2 border-primary/40 transition-all group-hover:w-8 group-hover:h-8" />
      <div className="absolute top-4 right-4 w-6 h-6 border-r-2 border-t-2 border-primary/40 transition-all group-hover:w-8 group-hover:h-8" />
      <div className="absolute bottom-4 left-4 w-6 h-6 border-l-2 border-b-2 border-primary/40 transition-all group-hover:w-8 group-hover:h-8" />
      <div className="absolute bottom-4 right-4 w-6 h-6 border-r-2 border-b-2 border-primary/40 transition-all group-hover:w-8 group-hover:h-8" />

      <motion.div
        animate={isDragActive ? { scale: 1.1 } : { scale: 1 }}
        transition={{ duration: 0.2 }}
        className="relative z-10"
      >
        <div className="relative inline-block mb-6">
          <UploadCloud
            className="h-12 w-12 text-primary mx-auto"
            strokeWidth={1.25}
          />
          <div className="absolute inset-0 bg-primary/30 blur-2xl" />
        </div>

        <h3 className="font-display text-3xl md:text-4xl mb-2 leading-tight">
          {isDragActive ? (
            <span className="italic text-primary">Drop it.</span>
          ) : (
            <>
              Drop your footage <span className="italic">here</span>
            </>
          )}
        </h3>

        <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
          or click to browse. Mix photos and videos freely — we'll arrange them
          into a seamless edit.
        </p>

        <div className="flex items-center justify-center gap-6 text-xs uppercase tracking-widest text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-3 w-3" />
            <span>JPG · PNG · WebP</span>
          </div>
          <div className="w-1 h-1 rounded-full bg-muted-foreground/40" />
          <div className="flex items-center gap-1.5">
            <Film className="h-3 w-3" />
            <span>MP4 · MOV · WebM</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
