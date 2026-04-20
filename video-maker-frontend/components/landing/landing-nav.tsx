"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Film } from "lucide-react";

export function LandingNav() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-40 border-b border-border/40 bg-background/60 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative">
            <Film className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div className="absolute inset-0 bg-primary/30 blur-xl group-hover:blur-2xl transition-all" />
          </div>
          <span className="font-display text-2xl tracking-tight">
            Reel<span className="text-primary">.</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8 text-sm">
          <Link href="#features" className="text-muted-foreground hover:text-foreground transition-colors">
            Features
          </Link>
          <Link href="#templates" className="text-muted-foreground hover:text-foreground transition-colors">
            Templates
          </Link>
          <Link href="#pricing" className="text-muted-foreground hover:text-foreground transition-colors">
            Pricing
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link href="/signup">
            <Button size="sm">Start free</Button>
          </Link>
        </div>
      </div>
    </nav>
  );
}
