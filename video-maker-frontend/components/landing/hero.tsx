"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center pt-16 overflow-hidden">
      {/* Spotlight gradient */}
      <div className="absolute inset-0 spotlight" />
      
      {/* Dot grid */}
      <div className="absolute inset-0 dot-grid opacity-40" />
      
      {/* Decorative corner frames */}
      <div className="absolute top-24 left-8 md:left-16 w-12 h-12 border-l-2 border-t-2 border-primary/40" />
      <div className="absolute top-24 right-8 md:right-16 w-12 h-12 border-r-2 border-t-2 border-primary/40" />
      <div className="absolute bottom-16 left-8 md:left-16 w-12 h-12 border-l-2 border-b-2 border-primary/40" />
      <div className="absolute bottom-16 right-8 md:right-16 w-12 h-12 border-r-2 border-b-2 border-primary/40" />

      <div className="container relative z-10 text-center max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-8 rounded-full border border-primary/20 bg-primary/5 text-xs uppercase tracking-widest text-primary">
            <Sparkles className="h-3 w-3" />
            <span>Now with AI-powered transitions</span>
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.15 }}
          className="font-display text-6xl md:text-8xl lg:text-[9rem] leading-[0.9] tracking-tight mb-8"
        >
          Your moments,
          <br />
          <span className="italic text-primary">beautifully</span> cut.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-12 leading-relaxed"
        >
          Upload photos and clips. Arrange them your way. Reel turns them into
          cinematic videos with transitions, music, and the attention of a
          hand-crafted edit.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link href="/signup">
            <Button size="lg" className="min-w-[180px]">
              Start creating
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="#templates">
            <Button variant="outline" size="lg" className="min-w-[180px]">
              See templates
            </Button>
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1 }}
          className="mt-20 pt-8 border-t border-border/40 flex flex-wrap items-center justify-center gap-8 md:gap-16 text-xs uppercase tracking-widest text-muted-foreground"
        >
          <span>No watermark</span>
          <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
          <span>4K export</span>
          <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
          <span>Free forever</span>
          <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
          <span>No credit card</span>
        </motion.div>
      </div>
    </section>
  );
}
