"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Upload, Palette } from "lucide-react";
import type { BrandSettings } from "@/types";

export default function SettingsPage() {
  const [brand, setBrand] = useState<BrandSettings>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/brand")
      .then((r) => r.json())
      .then((d) => {
        if (d.brand) setBrand(d.brand);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.includes("png") && !file.type.includes("webp")) {
      toast.error("Logo must be PNG or WebP");
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (logoFile) {
        const fd = new FormData();
        fd.append("logo", logoFile);
        const r = await fetch("/api/brand/logo", { method: "POST", body: fd });
        if (!r.ok) {
          const d = await r.json();
          throw new Error(d.error || "Logo upload failed");
        }
        const d = await r.json();
        setBrand((b) => ({ ...b, logo_path: d.logo_path }));
        setLogoFile(null);
      }

      const r = await fetch("/api/brand", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studio_name: brand.studio_name,
          studio_handle: brand.studio_handle,
          primary_color: brand.primary_color,
          accent_color: brand.accent_color,
        }),
      });
      if (!r.ok) {
        const d = await r.json();
        throw new Error(d.error || "Save failed");
      }
      toast.success("Brand settings saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto space-y-10">
      <header>
        <p className="text-xs uppercase tracking-widest text-primary mb-3">— Settings</p>
        <h1 className="font-display text-4xl md:text-5xl">Studio Brand</h1>
        <p className="text-muted-foreground mt-2">
          Used in interior design templates for intro / outro cards and text overlays.
        </p>
      </header>

      <section className="space-y-6">
        {/* Logo uploader */}
        <div className="space-y-2">
          <Label>Studio Logo</Label>
          <p className="text-xs text-muted-foreground">PNG or WebP with transparent background. Max 5MB.</p>
          <div className="flex items-center gap-4">
            {(logoPreview || brand.logo_path) && (
              <div className="w-16 h-16 rounded-lg border border-border overflow-hidden bg-secondary/30 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoPreview ?? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/uploads/${brand.logo_path}`}
                  alt="Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              {brand.logo_path ? "Replace Logo" : "Upload Logo"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/webp"
              className="hidden"
              onChange={handleLogoChange}
            />
          </div>
        </div>

        {/* Studio info */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="studio_name">Studio Name</Label>
            <Input
              id="studio_name"
              placeholder="Priya Design Co"
              value={brand.studio_name ?? ""}
              onChange={(e) => setBrand((b) => ({ ...b, studio_name: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="studio_handle">Handle</Label>
            <Input
              id="studio_handle"
              placeholder="@priyadesignco"
              value={brand.studio_handle ?? ""}
              onChange={(e) => setBrand((b) => ({ ...b, studio_handle: e.target.value }))}
            />
          </div>
        </div>

        {/* Brand colors */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-muted-foreground" />
            <Label>Brand Colors</Label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="primary_color" className="text-xs text-muted-foreground">Primary</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brand.primary_color ?? "#2E1F1B"}
                  onChange={(e) => setBrand((b) => ({ ...b, primary_color: e.target.value }))}
                  className="w-10 h-10 rounded border border-border cursor-pointer"
                />
                <Input
                  id="primary_color"
                  placeholder="#2E1F1B"
                  value={brand.primary_color ?? ""}
                  onChange={(e) => setBrand((b) => ({ ...b, primary_color: e.target.value }))}
                  className="font-mono text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="accent_color" className="text-xs text-muted-foreground">Accent</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brand.accent_color ?? "#D4A574"}
                  onChange={(e) => setBrand((b) => ({ ...b, accent_color: e.target.value }))}
                  className="w-10 h-10 rounded border border-border cursor-pointer"
                />
                <Input
                  id="accent_color"
                  placeholder="#D4A574"
                  value={brand.accent_color ?? ""}
                  onChange={(e) => setBrand((b) => ({ ...b, accent_color: e.target.value }))}
                  className="font-mono text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preview swatch */}
        {(brand.primary_color || brand.accent_color) && (
          <div className="rounded-lg overflow-hidden border border-border">
            <div
              className="h-20 flex items-center justify-center"
              style={{ backgroundColor: brand.primary_color ?? "#2E1F1B" }}
            >
              <span
                className="font-display text-2xl"
                style={{ color: brand.accent_color ?? "#D4A574" }}
              >
                {brand.studio_name || "Your Studio"}
              </span>
            </div>
          </div>
        )}

        <Button onClick={handleSave} disabled={saving} className="w-full">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Brand Settings"}
        </Button>
      </section>
    </div>
  );
}
