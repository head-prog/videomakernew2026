import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const pairSchema = z.object({
  before_media_id: z.string().uuid(),
  after_media_id: z.string().uuid(),
  room_label: z.string().max(100).optional(),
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

  const { data } = await supabase
    .from("before_after_pairs")
    .select("*")
    .eq("project_id", id)
    .order("order_index");

  return NextResponse.json({ pairs: data ?? [] });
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
  const parsed = pairSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data: existing } = await supabase
    .from("before_after_pairs")
    .select("id")
    .eq("project_id", id)
    .order("order_index", { ascending: false })
    .limit(1);

  const nextIndex = existing && existing.length > 0 ? (existing[0] as { id: string } & Record<string, number>).order_index + 1 : 0;

  const { data, error } = await supabase
    .from("before_after_pairs")
    .insert({
      project_id: id,
      before_media_id: parsed.data.before_media_id,
      after_media_id: parsed.data.after_media_id,
      room_label: parsed.data.room_label ?? null,
      order_index: nextIndex,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pair: data });
}
