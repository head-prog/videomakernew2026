"use client";

import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, rectSortingStrategy,
  useSortable, sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion, AnimatePresence } from "framer-motion";
import { X, GripVertical, Clock, Film, ImageIcon } from "lucide-react";
import { useEditorStore, type MediaItem } from "@/lib/editor-store";
import { cn, formatDuration } from "@/lib/utils";
import { isInteriorTemplate } from "@/lib/interior-templates";
import { CategoryChip } from "./design-mode/category-chip";
import type { DesignCategory } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

function SortableCard({ item, index }: { item: MediaItem; index: number }) {
  const {
    attributes, listeners, setNodeRef, transform, transition, isDragging,
  } = useSortable({ id: item.id });

  const removeItem = useEditorStore((s) => s.removeItem);
  const mode = useEditorStore((s) => s.mode);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const template = useEditorStore((s) => s.template);
  const projectId = useEditorStore((s) => s.projectId);
  const setDesignCategory = useEditorStore((s) => s.setDesignCategory);
  const isSelected = selectedClipId === item.id;
  const showDesignTools = isInteriorTemplate(template);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  const handleCategoryChange = async (mediaId: string, category: DesignCategory | null) => {
    setDesignCategory(mediaId, category);
    if (projectId && item.filePath) {
      const supabase = createClient();
      const { error } = await supabase
        .from("project_media")
        .update({ design_category: category })
        .eq("id", mediaId);
      if (error) toast.error("Failed to save category");
    }
  };

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      onClick={() => { if (mode === "custom") selectClip(isSelected ? null : item.id); }}
      className={cn(
        "group relative aspect-[4/5] rounded-lg overflow-hidden border-2 transition-all",
        isDragging ? "border-primary shadow-2xl" : isSelected ? "border-primary shadow-[0_0_20px_hsl(var(--primary)/0.3)]" : "border-border hover:border-primary/40",
        mode === "custom" && "cursor-pointer"
      )}
    >
      {/* Media preview */}
      {item.type === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.previewUrl} alt="" className="w-full h-full object-cover" draggable={false} />
      ) : (
        <video src={item.previewUrl} className="w-full h-full object-cover" muted playsInline />
      )}

      {/* Dark overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />

      {/* Order number */}
      <div className="absolute top-3 left-3 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-xs font-bold shadow-lg">
        {String(index + 1).padStart(2, "0")}
      </div>

      {/* Type badge (hidden when design tools shown — category chip replaces it) */}
      {!showDesignTools && (
        <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/60 backdrop-blur-sm flex items-center gap-1 text-[10px] uppercase tracking-widest text-white font-medium">
          {item.type === "image" ? <ImageIcon className="h-3 w-3" /> : <Film className="h-3 w-3" />}
          {item.type}
        </div>
      )}

      {/* Category chip — shown when interior template active */}
      {showDesignTools && (
        <div className="absolute top-3 right-3">
          <CategoryChip
            mediaId={item.id}
            currentCategory={item.design_category}
            currentLabel={item.design_label}
            onCategoryChange={handleCategoryChange}
          />
        </div>
      )}

      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label="Drag to reorder"
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 backdrop-blur-sm rounded-full p-2">
          <GripVertical className="h-5 w-5 text-white" />
        </div>
      </button>

      {/* Delete button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          removeItem(item.id);
        }}
        className={cn(
          "absolute opacity-0 group-hover:opacity-100 transition-opacity z-10",
          showDesignTools ? "top-9 right-3" : "top-3 right-3 mt-8"
        )}
      >
        <div className="w-7 h-7 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-lg hover:bg-destructive/90">
          <X className="h-3.5 w-3.5" />
        </div>
      </button>

      {/* Footer info */}
      <div className="absolute bottom-0 left-0 right-0 p-3 pointer-events-none">
        <div className="flex items-center gap-1.5 text-xs text-white/90">
          <Clock className="h-3 w-3" />
          <span className="font-mono">{formatDuration(item.duration)}</span>
        </div>
        {showDesignTools && item.design_label && (
          <p className="text-[10px] text-white/70 mt-0.5 truncate">{item.design_label}</p>
        )}
      </div>

      {/* Upload progress */}
      {item.uploading && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
          <div className="h-full bg-primary transition-all" style={{ width: `${item.progress}%` }} />
        </div>
      )}
    </motion.div>
  );
}

export function MediaGrid() {
  const items = useEditorStore((s) => s.items);
  const reorderItems = useEditorStore((s) => s.reorderItems);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    reorderItems(oldIndex, newIndex);
  };

  if (items.length === 0) return null;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          <AnimatePresence>
            {items.map((item, index) => (
              <SortableCard key={item.id} item={item} index={index} />
            ))}
          </AnimatePresence>
        </div>
      </SortableContext>
    </DndContext>
  );
}
