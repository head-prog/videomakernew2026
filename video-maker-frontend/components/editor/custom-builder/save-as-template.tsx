"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useEditorStore } from "@/lib/editor-store";
import { toast } from "sonner";
import { Bookmark, Loader2 } from "lucide-react";

export function SaveAsTemplate() {
  const projectId = useEditorStore((s) => s.projectId);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !projectId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/user-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, name: name.trim(), description: description.trim() || undefined }),
      });
      if (!res.ok) throw new Error("Failed to save template");
      toast.success("Template saved!");
      setOpen(false);
      setName("");
      setDescription("");
    } catch {
      toast.error("Could not save template");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full">
          <Bookmark className="h-3.5 w-3.5" />
          Save as Template
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Save as Template</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Template Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My Cinematic Style" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Description (optional)</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Warm tones, slow zoom…" />
          </div>
          <Button className="w-full" onClick={handleSave} disabled={!name.trim() || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Template"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
