"use client";

import { motion } from "framer-motion";
import {
  Upload, MoveHorizontal, Music, Palette, Download, Zap
} from "lucide-react";

const features = [
  {
    icon: Upload,
    title: "Drag. Drop. Done.",
    description: "Upload hundreds of photos and clips at once. We handle the rest.",
    span: "md:col-span-2",
  },
  {
    icon: MoveHorizontal,
    title: "Perfect order",
    description: "Drag to reorder. Preview in real time.",
    span: "",
  },
  {
    icon: Palette,
    title: "Six curated styles",
    description: "Cinematic. Travel. Wedding. Birthday. Minimal. Vibrant.",
    span: "",
  },
  {
    icon: Music,
    title: "Sound that fits",
    description: "Royalty-free library with moods that match your edit.",
    span: "md:col-span-2",
  },
  {
    icon: Zap,
    title: "Quick renders",
    description: "Most videos finish in under a minute.",
    span: "",
  },
  {
    icon: Download,
    title: "Export anywhere",
    description: "1080p, 4K, or square for socials. MP4 that plays everywhere.",
    span: "md:col-span-2",
  },
];

export function Features() {
  return (
    <section id="features" className="py-32 relative">
      <div className="container">
        <div className="max-w-2xl mb-20">
          <p className="text-xs uppercase tracking-widest text-primary mb-4">
            — What's inside
          </p>
          <h2 className="font-display text-5xl md:text-6xl leading-[1.05] tracking-tight">
            Everything for a{" "}
            <span className="italic">great edit.</span>
            <br />
            Nothing you don't need.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.08 }}
              className={`${feature.span} group relative p-8 rounded-lg border border-border bg-card hover:border-primary/40 transition-colors overflow-hidden`}
            >
              <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-primary/5 blur-3xl group-hover:bg-primary/10 transition-colors" />
              
              <feature.icon className="h-8 w-8 text-primary mb-6" strokeWidth={1.5} />
              
              <h3 className="font-display text-3xl mb-3 leading-tight">
                {feature.title}
              </h3>
              
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
