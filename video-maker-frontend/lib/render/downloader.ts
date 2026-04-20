import fs from "fs/promises";
import path from "path";
import type { SupabaseClient } from "@supabase/supabase-js";

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
  throw lastErr;
}

export async function downloadFile(
  supabase: SupabaseClient,
  bucket: string,
  storagePath: string,
  destPath: string
): Promise<void> {
  await withRetry(async () => {
    const { data, error } = await supabase.storage.from(bucket).download(storagePath);
    if (error || !data) throw new Error(`Download failed: ${storagePath} — ${error?.message}`);
    const buffer = Buffer.from(await data.arrayBuffer());
    await fs.writeFile(destPath, buffer);
  });
}

export async function downloadMedia(
  media: Array<{ file_path: string; file_type: string; order_index: number }>,
  workDir: string,
  supabase: SupabaseClient,
  onProgress: (percent: number) => void
): Promise<Array<{ localPath: string; type: "image" | "video"; order: number; originalPath: string }>> {
  const results = [];
  for (let i = 0; i < media.length; i++) {
    const item = media[i];
    const ext = item.file_path.split(".").pop() || "bin";
    const localPath = path.join(workDir, `media_${item.order_index}.${ext}`);
    await downloadFile(supabase, "uploads", item.file_path, localPath);
    results.push({
      localPath,
      type: item.file_type as "image" | "video",
      order: item.order_index,
      originalPath: item.file_path,
    });
    onProgress(((i + 1) / media.length) * 100);
  }
  return results;
}

export async function downloadMusic(
  musicPath: string,
  workDir: string,
  supabase: SupabaseClient
): Promise<string> {
  const ext = musicPath.split(".").pop() || "mp3";
  const localPath = path.join(workDir, `music.${ext}`);
  await downloadFile(supabase, "music", musicPath, localPath);
  return localPath;
}
