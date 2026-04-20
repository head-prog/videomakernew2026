import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
const MAX_FILE_SIZE = (Number(process.env.RENDER_MAX_FILE_SIZE_MB) || 500) * 1024 * 1024;

const schema = z.object({
  projectId: z.string().uuid(),
  files: z.array(z.object({
    name: z.string(),
    size: z.number().max(MAX_FILE_SIZE, "File too large"),
    type: z.string(),
  })).min(1).max(50),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { projectId, files } = parsed.data;

  // Verify ownership
  const { data: project } = await supabase.from("projects").select("id").eq("id", projectId).eq("user_id", user.id).single();
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 403 });

  const service = createServiceClient();
  const signedUrls = [];

  for (const file of files) {
    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const uuid = crypto.randomUUID();
    const path = `${user.id}/${projectId}/${uuid}.${ext}`;

    const { data, error } = await service.storage.from("uploads").createSignedUploadUrl(path);
    if (error || !data) {
      return NextResponse.json({ error: "Could not create signed URL" }, { status: 500 });
    }

    signedUrls.push({
      originalName: file.name,
      path,
      signedUrl: data.signedUrl,
      token: data.token,
    });
  }

  return NextResponse.json({ signedUrls });
}
