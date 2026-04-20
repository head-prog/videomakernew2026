import { spawn } from "child_process";
import path from "path";
// @ts-ignore
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

export async function generateThumbnail(videoPath: string, workDir: string): Promise<string> {
  const thumbPath = path.join(workDir, "thumbnail.jpg");
  const ffmpegPath: string = ffmpegInstaller.path;

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, [
      "-i", videoPath,
      "-ss", "00:00:01",
      "-vframes", "1",
      "-q:v", "2",
      "-y", thumbPath,
    ]);

    proc.on("close", (code) => {
      if (code === 0) resolve(thumbPath);
      else reject(new Error(`Thumbnail generation failed with code ${code}`));
    });
    proc.on("error", reject);
  });
}
