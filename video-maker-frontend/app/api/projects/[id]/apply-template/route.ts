import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { UserTemplateConfig } from "@/types";

const schema = z.object({ templateId: z.string().uuid() });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: project } = await supabase.from("projects").select("id").eq("id", id).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data: tmpl } = await supabase
    .from("user_templates")
    .select("config")
    .eq("id", parsed.data.templateId)
    .eq("user_id", user.id)
    .single();
  if (!tmpl) return NextResponse.json({ error: "Template not found" }, { status: 404 });

  const config = tmpl.config as UserTemplateConfig;
  const base = config.baseSettings;

  const { data: media } = await supabase
    .from("project_media")
    .select("id, order_index")
    .eq("project_id", id)
    .order("order_index");

  const clips = media || [];

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const posLabel = i === 0 ? "first" : i === clips.length - 1 ? "last" : "middle";

    const override = config.clipSettings?.find(
      (s) => s.position === posLabel || s.position === i
    );

    await supabase.from("project_media").update({
      duration: override?.duration ?? base.defaultDuration,
      transition_out: override?.transitionOut ?? base.defaultTransition,
      transition_duration: override?.transitionDuration ?? base.defaultTransitionDuration,
      effect: override?.effect ?? base.defaultEffect,
      filter: override?.filter ?? base.defaultFilter,
      text_overlay: override?.textOverlay ?? null,
    }).eq("id", clip.id);
  }

  // Increment use_count
  // Increment use_count (best-effort, fire and forget)
  void (async () => {
    try {
      const { data } = await supabase.from("user_templates").select("use_count").eq("id", parsed.data.templateId).single();
      if (data) await supabase.from("user_templates").update({ use_count: (data.use_count || 0) + 1 }).eq("id", parsed.data.templateId);
    } catch {}
  })();

  return NextResponse.json({ success: true, updated: clips.length });
}
