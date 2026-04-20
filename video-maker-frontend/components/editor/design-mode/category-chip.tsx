"use client";

import { Video, Box, Grid3x3, ArrowLeft, ArrowRight, Layers, Image, Star, Tag } from "lucide-react";
import type { DesignCategory } from "@/types";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CATEGORIES: { id: DesignCategory; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "site_video", label: "Site Video", icon: Video },
  { id: "render_3d", label: "3D Render", icon: Box },
  { id: "floor_plan", label: "Floor Plan", icon: Grid3x3 },
  { id: "before_photo", label: "Before", icon: ArrowLeft },
  { id: "after_photo", label: "After", icon: ArrowRight },
  { id: "material", label: "Material", icon: Layers },
  { id: "mood_board", label: "Mood Board", icon: Image },
  { id: "brand_asset", label: "Brand", icon: Star },
];

const CATEGORY_COLORS: Record<DesignCategory, string> = {
  site_video: "bg-blue-500/80",
  render_3d: "bg-violet-500/80",
  floor_plan: "bg-cyan-500/80",
  before_photo: "bg-orange-500/80",
  after_photo: "bg-emerald-500/80",
  material: "bg-stone-500/80",
  mood_board: "bg-pink-500/80",
  brand_asset: "bg-amber-500/80",
};

interface CategoryChipProps {
  mediaId: string;
  currentCategory: DesignCategory | null;
  currentLabel?: string | null;
  onCategoryChange: (mediaId: string, category: DesignCategory | null) => void;
}

export function CategoryChip({ mediaId, currentCategory, onCategoryChange }: CategoryChipProps) {
  const cat = currentCategory ? CATEGORIES.find((c) => c.id === currentCategory) : null;
  const Icon = cat?.icon ?? Tag;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] text-white font-medium backdrop-blur-sm transition-all",
            currentCategory ? CATEGORY_COLORS[currentCategory] : "bg-black/60 hover:bg-black/80"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <Icon className="h-2.5 w-2.5" />
          {cat?.label ?? "Categorize"}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {CATEGORIES.map((c) => {
          const CIcon = c.icon;
          return (
            <DropdownMenuItem
              key={c.id}
              onClick={(e) => {
                e.stopPropagation();
                onCategoryChange(mediaId, c.id);
              }}
              className={cn(
                "gap-2 text-xs cursor-pointer",
                currentCategory === c.id && "bg-primary/10 text-primary"
              )}
            >
              <CIcon className="h-3.5 w-3.5" />
              {c.label}
            </DropdownMenuItem>
          );
        })}
        {currentCategory && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              onCategoryChange(mediaId, null);
            }}
            className="gap-2 text-xs cursor-pointer text-muted-foreground"
          >
            Clear category
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
