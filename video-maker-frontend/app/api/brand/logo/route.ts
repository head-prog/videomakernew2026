import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("logo") as File | null;
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

  if (!file.type.includes("png") && !file.type.includes("webp")) {
    return NextResponse.json({ error: "Logo must be PNG or WebP with transparent background" }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Logo must be under 5MB" }, { status: 400 });
  }

  const service = createServiceClient();
  const path = `brand_assets/${user.id}/logo.png`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await service.storage
    .from("uploads")
    .upload(path, buffer, { contentType: "image/png", upsert: true });

  if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

  const { data: existing } = await supabase
    .from("profiles")
    .select("brand_settings")
    .eq("id", user.id)
    .single();

  const merged = { ...(existing?.brand_settings ?? {}), logo_path: path };

  await supabase
    .from("profiles")
    .update({ brand_settings: merged })
    .eq("id", user.id);

  const { data: { publicUrl } } = service.storage.from("uploads").getPublicUrl(path);

  return NextResponse.json({ logo_path: path, logo_url: publicUrl });
}
