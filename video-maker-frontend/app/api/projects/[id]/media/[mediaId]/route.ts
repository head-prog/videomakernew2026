import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  duration: z.number().min(0.5).max(10).optional(),
  transition_out: z.string().optional(),
  transition_duration: z.number().min(0.1).max(2).optional(),
  effect: z.enum(["none", "zoom-in", "zoom-out", "pan-left", "pan-right", "ken-burns"]).optional(),
  filter: z.enum(["none", "warm", "cool", "vintage", "bw", "vivid", "fade"]).optional(),
  text_overlay: z.object({
    text: z.string().max(80),
    position: z.enum(["top", "center", "bottom", "top-left", "bottom-right"]),
    size: z.enum(["small", "medium", "large", "huge"]),
    color: z.string(),
    fontFamily: z.enum(["display", "sans", "mono"]),
    fadeIn: z.number().min(0).max(5),
    fadeOut: z.number().min(0).max(5),
    bgColor: z.string().optional(),
    bgOpacity: z.number().min(0).max(1).optional(),
  }).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; mediaId: string }> }
) {
  const { id, mediaId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify ownership via project
  const { data: project } = await supabase
    .from("projects").select("id").eq("id", id).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase
    .from("project_media")
    .update(parsed.data)
    .eq("id", mediaId)
    .eq("project_id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, media: data });
}
