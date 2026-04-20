"use client";

import { useState, useEffect, useRef } from "react";
import { Music, Play, Pause, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useEditorStore } from "@/lib/editor-store";
import { cn } from "@/lib/utils";

interface Track {
  id: string;
  title: string;
  artist: string | null;
  duration: number;
  mood: string | null;
  previewUrl: string;
}

const MOOD_COLORS: Record<string, string> = {
  calm: "from-teal-500 to-emerald-600",
  upbeat: "from-amber-500 to-orange-600",
  cinematic: "from-purple-500 to-fuchsia-600",
  chill: "from-blue-500 to-indigo-600",
  epic: "from-red-500 to-orange-600",
  moody: "from-slate-500 to-slate-700",
  wedding: "from-rose-400 to-pink-500",
  birthday: "from-yellow-400 to-orange-400",
};

export function MusicPicker() {
  const musicId = useEditorStore((s) => s.musicId);
  const setMusicId = useEditorStore((s) => s.setMusicId);

  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/music")
      .then((r) => r.json())
      .then((data) => setTracks(data.tracks || []))
      .catch(() => setTracks([]))
      .finally(() => setLoading(false));
  }, [open]);

  const togglePlay = (track: Track) => {
    if (playingId === track.id) {
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(track.previewUrl);
      audio.play().catch(() => {});
      audio.onended = () => setPlayingId(null);
      audioRef.current = audio;
      setPlayingId(track.id);
    }
  };

  const handleSelect = (id: string | null) => {
    audioRef.current?.pause();
    setPlayingId(null);
    setMusicId(id);
    setOpen(false);
  };

  const selected = tracks.find((t) => t.id === musicId);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { audioRef.current?.pause(); setPlayingId(null); } setOpen(v); }}>
      <DialogTrigger asChild>
        <button className="w-full p-3 rounded-lg border border-border hover:border-primary/40 hover:bg-secondary/30 transition-all group text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center shrink-0">
              <Music className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              {selected ? (
                <>
                  <p className="font-medium text-sm truncate">{selected.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{selected.artist}</p>
                </>
              ) : (
                <>
                  <p className="font-medium text-sm">No music</p>
                  <p className="text-xs text-muted-foreground">Click to browse library</p>
                </>
              )}
            </div>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Music Library</DialogTitle>
          <DialogDescription>Royalty-free tracks. Pick one that matches your edit.</DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto -mx-6 px-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 pb-4">
              <button
                onClick={() => handleSelect(null)}
                className={cn(
                  "w-full p-3 rounded-lg border flex items-center gap-3 transition-all text-left",
                  !musicId ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                )}
              >
                <div className="w-12 h-12 rounded bg-muted flex items-center justify-center shrink-0">
                  <Music className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-sm">No background music</p>
                  <p className="text-xs text-muted-foreground">Silent video</p>
                </div>
                {!musicId && <Check className="h-4 w-4 text-primary" />}
              </button>

              {tracks.length === 0 && !loading && (
                <p className="text-sm text-muted-foreground text-center py-6">No tracks available yet.</p>
              )}

              {tracks.map((track) => {
                const isSelected = musicId === track.id;
                const isPlaying = playingId === track.id;
                const gradient = MOOD_COLORS[track.mood || "calm"];

                return (
                  <div
                    key={track.id}
                    className={cn(
                      "w-full p-3 rounded-lg border flex items-center gap-3 transition-all",
                      isSelected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                    )}
                  >
                    <button
                      onClick={() => togglePlay(track)}
                      className={cn("w-12 h-12 rounded bg-gradient-to-br flex items-center justify-center shrink-0 hover:scale-105 transition-transform", gradient)}
                    >
                      {isPlaying
                        ? <Pause className="h-4 w-4 text-white" fill="white" />
                        : <Play className="h-4 w-4 text-white ml-0.5" fill="white" />
                      }
                    </button>
                    <button onClick={() => handleSelect(track.id)} className="flex-1 flex items-center gap-3 text-left min-w-0">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{track.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{track.artist} · {track.mood}</p>
                      </div>
                      <span className="text-xs font-mono text-muted-foreground">
                        {Math.floor(track.duration / 60)}:{String(Math.round(track.duration) % 60).padStart(2, "0")}
                      </span>
                      {isSelected && <Check className="h-4 w-4 text-primary" />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
