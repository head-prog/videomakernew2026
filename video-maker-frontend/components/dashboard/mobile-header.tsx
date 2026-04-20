"use client";

import Link from "next/link";
import { Film, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function MobileHeader() {
  return (
    <header className="lg:hidden sticky top-0 z-40 border-b border-border/40 bg-background/80 backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <Film className="h-5 w-5 text-primary" strokeWidth={1.5} />
          <span className="font-display text-xl tracking-tight">
            Reel<span className="text-primary">.</span>
          </span>
        </Link>
        <Link href="/projects/new">
          <Button size="sm" variant="outline">
            <Plus className="h-4 w-4" />
            New
          </Button>
        </Link>
      </div>
    </header>
  );
}
