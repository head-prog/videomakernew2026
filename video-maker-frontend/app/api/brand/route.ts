import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const brandSchema = z.object({
  studio_name: z.string().max(100).optional(),
  studio_handle: z.string().max(100).optional(),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data } = await supabase
    .from("profiles")
    .select("brand_settings")
    .eq("id", user.id)
    .single();

  return NextResponse.json({ brand: data?.brand_settings ?? null });
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = brandSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data: existing } = await supabase
    .from("profiles")
    .select("brand_settings")
    .eq("id", user.id)
    .single();

  const merged = { ...(existing?.brand_settings ?? {}), ...parsed.data };

  const { error } = await supabase
    .from("profiles")
    .update({ brand_settings: merged })
    .eq("id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ brand: merged });
}
