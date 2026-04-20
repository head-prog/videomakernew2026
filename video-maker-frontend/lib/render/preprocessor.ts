import path from "path";
import sharp from "sharp";

const MAX_DIMENSION = 2160; // Downscale 4K+ before FFmpeg

export async function preprocessMedia(
  files: Array<{ localPath: string; type: "image" | "video"; order: number }>,
  workDir: string,
  onProgress: (percent: number) => void
): Promise<Array<{ localPath: string; type: "image" | "video"; order: number }>> {
  const results = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (file.type === "image") {
      const ext = path.extname(file.localPath).toLowerCase();
      const outPath = path.join(workDir, `proc_${file.order}.jpg`);

      try {
        const img = sharp(file.localPath).rotate(); // auto-rotate via EXIF
        const meta = await img.metadata();

        if (
          (meta.width && meta.width > MAX_DIMENSION) ||
          (meta.height && meta.height > MAX_DIMENSION)
        ) {
          await img
            .resize(MAX_DIMENSION, MAX_DIMENSION, { fit: "inside", withoutEnlargement: true })
            .jpeg({ quality: 92 })
            .toFile(outPath);
        } else if (ext === ".heic" || ext === ".heif" || ext === ".webp") {
          await img.jpeg({ quality: 92 }).toFile(outPath);
        } else {
          // Already a usable format — still normalize via sharp to strip odd metadata
          await img.jpeg({ quality: 92 }).toFile(outPath);
        }
        results.push({ localPath: outPath, type: "image" as const, order: file.order });
      } catch {
        // Corrupt image — skip with warning, use original
        console.warn(`[preprocessor] Failed to process ${file.localPath}, using original`);
        results.push(file);
      }
    } else {
      results.push(file);
    }
    onProgress(((i + 1) / files.length) * 100);
  }
  return results;
}
