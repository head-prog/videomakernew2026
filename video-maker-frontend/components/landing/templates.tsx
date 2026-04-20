"use client";

import { motion } from "framer-motion";
import { TEMPLATES } from "@/types";

export function Templates() {
  return (
    <section id="templates" className="py-32 relative border-t border-border/40">
      <div className="container">
        <div className="max-w-2xl mb-16">
          <p className="text-xs uppercase tracking-widest text-primary mb-4">
            — Style pack
          </p>
          <h2 className="font-display text-5xl md:text-6xl leading-[1.05] tracking-tight">
            Pick a mood.
            <br />
            <span className="italic">We'll do the rest.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {TEMPLATES.map((template, i) => (
            <motion.div
              key={template.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="group cursor-pointer"
            >
              <div className={`relative aspect-[4/5] rounded-lg overflow-hidden bg-gradient-to-br ${template.accent} mb-4`}>
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                
                {/* Film strip effect */}
                <div className="absolute left-0 top-0 bottom-0 w-6 bg-black/40 flex flex-col justify-around py-4">
                  {[...Array(8)].map((_, idx) => (
                    <div key={idx} className="h-2 w-3 bg-background/80 mx-auto rounded-sm" />
                  ))}
                </div>
                <div className="absolute right-0 top-0 bottom-0 w-6 bg-black/40 flex flex-col justify-around py-4">
                  {[...Array(8)].map((_, idx) => (
                    <div key={idx} className="h-2 w-3 bg-background/80 mx-auto rounded-sm" />
                  ))}
                </div>

                {/* Number */}
                <div className="absolute top-4 right-10 font-mono text-xs uppercase tracking-wider text-white/80">
                  №{String(i + 1).padStart(2, "0")}
                </div>

                {/* Title */}
                <div className="absolute bottom-6 left-10 right-10">
                  <h3 className="font-display text-3xl text-white mb-1">
                    {template.name}
                  </h3>
                  <p className="text-white/80 text-sm leading-snug">
                    {template.description}
                  </p>
                </div>

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
