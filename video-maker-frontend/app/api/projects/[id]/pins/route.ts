import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const pinSchema = z.object({
  media_id: z.string().uuid(),
  label: z.string().min(1).max(100),
  x_percent: z.number().min(0).max(100),
  y_percent: z.number().min(0).max(100),
  order_index: z.number().int().min(0).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: project } = await supabase
    .from("projects").select("id").eq("id", id).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: media } = await supabase
    .from("project_media")
    .select("id")
    .eq("project_id", id)
    .eq("design_category", "floor_plan");

  const floorPlanIds = (media ?? []).map((m) => m.id);
  if (floorPlanIds.length === 0) return NextResponse.json({ pins: [] });

  const { data } = await supabase
    .from("floor_plan_pins")
    .select("*")
    .in("media_id", floorPlanIds)
    .order("order_index");

  return NextResponse.json({ pins: data ?? [] });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: project } = await supabase
    .from("projects").select("id").eq("id", id).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = pinSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase
    .from("floor_plan_pins")
    .insert(parsed.data)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pin: data });
}
