import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(req: NextRequest) {
  const mood = req.nextUrl.searchParams.get("mood");
  const service = createServiceClient();

  let query = service.from("music").select("*").eq("is_public", true).order("title");
  if (mood) query = query.eq("mood", mood);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const tracks = (data || []).map((track) => {
    const { data: urlData } = service.storage.from("music").getPublicUrl(track.file_path);
    return {
      id: track.id,
      title: track.title,
      artist: track.artist,
      duration: track.duration,
      mood: track.mood,
      previewUrl: urlData.publicUrl,
    };
  });

  return NextResponse.json({ tracks });
}
