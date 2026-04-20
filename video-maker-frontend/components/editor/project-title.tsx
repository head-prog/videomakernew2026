"use client";

import { useEditorStore } from "@/lib/editor-store";
import { useState, useRef, useEffect } from "react";

export function ProjectTitle() {
  const title = useEditorStore((s) => s.title);
  const setTitle = useEditorStore((s) => s.setTitle);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === "Escape") setEditing(false);
        }}
        className="font-display text-4xl md:text-5xl tracking-tight bg-transparent border-b-2 border-primary focus:outline-none w-full max-w-2xl"
      />
    );
  }

  return (
    <h1
      onClick={() => setEditing(true)}
      className="font-display text-4xl md:text-5xl tracking-tight cursor-text hover:text-primary transition-colors group"
    >
      {title}
      <span className="ml-2 text-sm text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-widest">
        click to rename
      </span>
    </h1>
  );
}
