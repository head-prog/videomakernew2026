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

  // Verify ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id, status")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  // Check media count
  const { count } = await supabase
    .from("project_media")
    .select("*", { count: "exact", head: true })
    .eq("project_id", projectId);
  if (!count || count < 2) {
    return NextResponse.json({ error: "Add at least 2 files to render" }, { status: 400 });
  }

  // Check for active job
  const service = createServiceClient();
  const { data: activeJob } = await service
    .from("render_jobs")
    .select("id, status")
    .eq("project_id", projectId)
    .in("status", ["queued", "processing"])
    .maybeSingle();
  if (activeJob) {
    return NextResponse.json({ error: "Render already in progress" }, { status: 409 });
  }

  // Create job
  const { data: job, error: jobErr } = await service
    .from("render_jobs")
    .insert({ project_id: projectId, status: "queued", progress: 0 })
    .select()
    .single();
  if (jobErr || !job) return NextResponse.json({ error: "Could not create render job" }, { status: 500 });

  // Update project status
  await service.from("projects").update({ status: "rendering", progress: 0 }).eq("id", projectId);

  // Fire-and-forget render (never await)
  setImmediate(() => {
    renderVideo(job.id).catch((err) =>
      console.error("[api/render] Unhandled render error:", err)
    );
  });

  return NextResponse.json({ jobId: job.id, status: "queued" });
}
