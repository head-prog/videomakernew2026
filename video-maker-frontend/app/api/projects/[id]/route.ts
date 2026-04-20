import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: project } = await supabase.from("projects").select("id").eq("id", id).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const service = createServiceClient();

  // Delete storage files
  const { data: uploadFiles } = await service.storage.from("uploads").list(`${user.id}/${id}`);
  if (uploadFiles?.length) {
    await service.storage.from("uploads").remove(uploadFiles.map((f) => `${user.id}/${id}/${f.name}`));
  }
  const { data: outputFiles } = await service.storage.from("outputs").list(`${user.id}/${id}`);
  if (outputFiles?.length) {
    await service.storage.from("outputs").remove(outputFiles.map((f) => `${user.id}/${id}/${f.name}`));
  }

  // Delete project row (cascades to media + render_jobs)
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
