import Link from "next/link";
import { Film } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 vignette">
      {/* Left — Form */}
      <div className="flex flex-col justify-between p-8 md:p-12 lg:p-16">
        <Link href="/" className="flex items-center gap-2.5 w-fit group">
          <div className="relative">
            <Film className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div className="absolute inset-0 bg-primary/30 blur-xl group-hover:blur-2xl transition-all" />
          </div>
          <span className="font-display text-2xl tracking-tight">
            Reel<span className="text-primary">.</span>
          </span>
        </Link>

        <div className="max-w-md w-full mx-auto">
          {children}
        </div>

        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          © 2026 Reel · All rights reserved
        </p>
      </div>

      {/* Right — Visual */}
      <div className="hidden lg:block relative overflow-hidden bg-gradient-to-br from-amber-900/40 via-background to-background border-l border-border/40">
        <div className="absolute inset-0 dot-grid opacity-20" />
        
        {/* Decorative film strip */}
        <div className="absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[500px]">
          <div className="absolute left-0 top-0 bottom-0 w-12 bg-black/60 flex flex-col justify-around py-8">
            {[...Array(20)].map((_, idx) => (
              <div key={idx} className="h-4 w-6 bg-background/90 mx-auto rounded-sm" />
            ))}
          </div>
          <div className="absolute right-0 top-0 bottom-0 w-12 bg-black/60 flex flex-col justify-around py-8">
            {[...Array(20)].map((_, idx) => (
              <div key={idx} className="h-4 w-6 bg-background/90 mx-auto rounded-sm" />
            ))}
          </div>

          {/* Frames inside the film */}
          <div className="absolute inset-x-12 top-0 bottom-0 flex flex-col justify-around py-8 gap-4">
            {[
              "from-amber-600 to-orange-800",
              "from-rose-500 to-pink-700",
              "from-teal-500 to-emerald-700",
              "from-purple-500 to-fuchsia-700",
              "from-amber-500 to-red-700",
            ].map((gradient, idx) => (
              <div
                key={idx}
                className={`flex-1 bg-gradient-to-br ${gradient} rounded relative overflow-hidden`}
              >
                <div className="absolute inset-0 bg-black/20" />
                <div className="absolute bottom-2 left-3 font-mono text-[10px] uppercase tracking-wider text-white/70">
                  Frame №{String(idx + 1).padStart(3, "0")}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quote overlay */}
        <div className="absolute bottom-12 left-12 right-12 z-10">
          <p className="font-display italic text-2xl leading-snug text-foreground/90 mb-2">
            "Cinema is a matter of what's in the frame and what's out."
          </p>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            — Martin Scorsese
          </p>
        </div>
      </div>
    </div>
  );
}
