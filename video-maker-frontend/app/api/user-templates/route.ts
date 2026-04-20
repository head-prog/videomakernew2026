import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const createSchema = z.object({
  projectId: z.string().uuid(),
  name: z.string().min(1).max(80),
  description: z.string().max(200).optional(),
});

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("user_templates")
    .select("id, name, description, thumbnail_url, use_count, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ templates: data || [] });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { projectId, name, description } = parsed.data;

  const { data: project } = await supabase
    .from("projects")
    .select("id, template, thumbnail_url")
    .eq("id", projectId).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const { data: media } = await supabase
    .from("project_media")
    .select("duration, transition_out, transition_duration, effect, filter, text_overlay, order_index")
    .eq("project_id", projectId)
    .order("order_index");

  const clips = media || [];

  // Infer base settings from most common values
  const mostCommon = <T>(arr: T[]): T => {
    const freq = new Map<string, number>();
    arr.forEach((v) => freq.set(String(v), (freq.get(String(v)) || 0) + 1));
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
    return arr.find((v) => String(v) === top?.[0]) ?? arr[0];
  };

  const config = {
    version: 1 as const,
    name,
    baseSettings: {
      defaultDuration: clips.length ? clips.reduce((s, c) => s + c.duration, 0) / clips.length : 3,
      defaultTransition: mostCommon(clips.map((c) => c.transition_out || "fade")),
      defaultTransitionDuration: clips.length ? clips.reduce((s, c) => s + (c.transition_duration || 0.5), 0) / clips.length : 0.5,
      defaultEffect: mostCommon(clips.map((c) => c.effect || "none")),
      defaultFilter: mostCommon(clips.map((c) => c.filter || "none")),
    },
    clipSettings: clips.map((c, i) => ({
      position: i === 0 ? "first" as const : i === clips.length - 1 ? "last" as const : i,
      duration: c.duration,
      transitionOut: c.transition_out,
      transitionDuration: c.transition_duration,
      effect: c.effect,
      filter: c.filter,
      ...(c.text_overlay ? { textOverlay: c.text_overlay } : {}),
    })),
    outputPreset: { resolution: "1920x1080" as const, fps: 30 as const },
  };

  const { data: tmpl, error } = await supabase
    .from("user_templates")
    .insert({ user_id: user.id, name, description, config, thumbnail_url: project.thumbnail_url })
    .select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ template: tmpl });
}
