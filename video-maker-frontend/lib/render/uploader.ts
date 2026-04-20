import fs from "fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function uploadOutput(opts: {
  videoPath: string;
  thumbnailPath: string;
  userId: string;
  projectId: string;
  supabase: SupabaseClient;
  preview?: boolean;
}): Promise<{ video: string; thumbnail: string }> {
  const { videoPath, thumbnailPath, userId, projectId, supabase, preview = false } = opts;

  const videoBuffer = await fs.readFile(videoPath);
  const thumbBuffer = await fs.readFile(thumbnailPath);

  const prefix = preview ? "preview" : "video";
  const videoStoragePath = `${userId}/${projectId}/${prefix}.mp4`;
  const thumbStoragePath = `${userId}/${projectId}/${preview ? "preview-thumb" : "thumbnail"}.jpg`;

  const { error: videoErr } = await supabase.storage
    .from("outputs")
    .upload(videoStoragePath, videoBuffer, { contentType: "video/mp4", upsert: true });
  if (videoErr) throw new Error(`Video upload failed: ${videoErr.message}`);

  await supabase.storage
    .from("thumbnails")
    .upload(thumbStoragePath, thumbBuffer, { contentType: "image/jpeg", upsert: true })
    .catch((e) => console.warn("[uploader] thumb upload failed:", e));

  const { data: videoUrl } = supabase.storage.from("outputs").getPublicUrl(videoStoragePath);
  const { data: thumbUrl } = supabase.storage.from("thumbnails").getPublicUrl(thumbStoragePath);

  return { video: videoUrl.publicUrl, thumbnail: thumbUrl.publicUrl };
}
