import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { renderVideo } from "@/lib/render";

const schema = z.object({ projectId: z.string().uuid() });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { projectId } = parsed.data;

  const { data: project } = await supabase
    .from("projects").select("id").eq("id", projectId).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const { count } = await supabase
    .from("project_media").select("*", { count: "exact", head: true }).eq("project_id", projectId);
  if (!count || count < 2) return NextResponse.json({ error: "Add at least 2 files" }, { status: 400 });

  const service = createServiceClient();

  // Check for any active job
  const { data: activeJob } = await service
    .from("render_jobs")
    .select("id").eq("project_id", projectId).in("status", ["queued", "processing"]).maybeSingle();
  if (activeJob) return NextResponse.json({ error: "A render is already in progress" }, { status: 409 });

  const { data: job, error } = await service
    .from("render_jobs")
    .insert({ project_id: projectId, status: "queued", progress: 0 })
    .select().single();
  if (error || !job) return NextResponse.json({ error: "Could not create preview job" }, { status: 500 });

  setImmediate(() => {
    renderVideo(job.id, true).catch((e) => console.error("[api/render/preview]", e));
  });

  return NextResponse.json({ previewJobId: job.id, status: "queued" });
}
