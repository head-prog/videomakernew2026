import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function similarity(a: string, b: string): number {
  const normalize = (s: string) =>
    s.toLowerCase().replace(/[-_\s.]+/g, "").replace(/before|after|b4|bf|pre|post/g, "");
  const na = normalize(a);
  const nb = normalize(b);
  if (na === nb) return 1;
  const longer = na.length > nb.length ? na : nb;
  const shorter = na.length > nb.length ? nb : na;
  if (longer.length === 0) return 1;
  let matches = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (longer.includes(shorter[i])) matches++;
  }
  return matches / longer.length;
}

export async function POST(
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

  // Delete existing pairs
  await supabase.from("before_after_pairs").delete().eq("project_id", id);

  const { data: media } = await supabase
    .from("project_media")
    .select("id, file_path, design_category")
    .eq("project_id", id);

  const all = media ?? [];
  const befores = all.filter((m) => m.design_category === "before_photo");
  const afters = all.filter((m) => m.design_category === "after_photo");

  const pairs: { before_media_id: string; after_media_id: string; order_index: number }[] = [];
  const usedAfters = new Set<string>();

  for (const before of befores) {
    const beforeName = before.file_path.split("/").pop() ?? "";
    let best: { id: string; score: number } | null = null;

    for (const after of afters) {
      if (usedAfters.has(after.id)) continue;
      const afterName = after.file_path.split("/").pop() ?? "";
      const score = similarity(beforeName, afterName);
      if (!best || score > best.score) best = { id: after.id, score };
    }

    if (best) {
      usedAfters.add(best.id);
      pairs.push({
        before_media_id: before.id,
        after_media_id: best.id,
        order_index: pairs.length,
      });
    }
  }

  if (pairs.length === 0) {
    return NextResponse.json({ pairs: [] });
  }

  const { data: inserted, error } = await supabase
    .from("before_after_pairs")
    .insert(pairs.map((p) => ({ ...p, project_id: id })))
    .select();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pairs: inserted ?? [] });
}
