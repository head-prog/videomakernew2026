import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: job, error } = await supabase
    .from("render_jobs")
    .select(`
      id, status, progress, error_message, started_at, completed_at,
      projects!inner(output_url, user_id)
    `)
    .eq("id", jobId)
    .single();

  if (error || !job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const project = Array.isArray(job.projects) ? job.projects[0] : job.projects as any;
  if (project?.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    id: job.id,
    status: job.status,
    progress: job.progress,
    error_message: job.error_message,
    output_url: job.status === "completed" ? project?.output_url : null,
    started_at: job.started_at,
    completed_at: job.completed_at,
  });
}
