"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Film, ArrowRight } from "lucide-react";

export function CtaSection() {
  return (
    <section className="py-32 relative border-t border-border/40">
      <div className="absolute inset-0 spotlight opacity-50" />
      <div className="container relative z-10 text-center max-w-3xl">
        <h2 className="font-display text-6xl md:text-8xl leading-[0.9] tracking-tight mb-8">
          Ready to <span className="italic text-primary">make</span>
          <br />
          something great?
        </h2>
        <p className="text-lg text-muted-foreground mb-10 max-w-xl mx-auto">
          Start for free. No credit card. No watermarks. Export as many videos as
          you like.
        </p>
        <Link href="/signup">
          <Button size="lg" className="min-w-[220px]">
            Create your first video
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border/40 py-12">
      <div className="container">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-primary" strokeWidth={1.5} />
            <span className="font-display text-lg">
              Reel<span className="text-primary">.</span>
            </span>
          </Link>

          <div className="flex items-center gap-8 text-xs uppercase tracking-widest text-muted-foreground">
            <Link href="#" className="hover:text-foreground transition-colors">Privacy</Link>
            <Link href="#" className="hover:text-foreground transition-colors">Terms</Link>
            <Link href="#" className="hover:text-foreground transition-colors">Contact</Link>
          </div>

          <p className="text-xs text-muted-foreground font-mono">
            © 2026 REEL · Made with care
          </p>
        </div>
      </div>
    </footer>
  );
}
