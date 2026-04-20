import { spawn } from "child_process";
// @ts-ignore
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import { parseFFmpegProgress } from "./progress-parser";

const RENDER_TIMEOUT_MS = (Number(process.env.RENDER_MAX_DURATION_SECONDS) || 300) * 10 * 1000; // 10× the max video length

export function executeFFmpeg(
  args: string[],
  totalDuration: number,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpegPath: string = ffmpegInstaller.path;
    console.log("[ffmpeg] cmd:", ffmpegPath, args.join(" "));

    const proc = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });

    let lastUpdate = 0;
    let stderrBuffer = "";

    proc.stderr.on("data", (chunk: Buffer) => {
      const lines = chunk.toString();
      stderrBuffer += lines;

      const progress = parseFFmpegProgress(lines, totalDuration);
      if (progress !== null) {
        const now = Date.now();
        if (now - lastUpdate > 2000) {
          onProgress(progress);
          lastUpdate = now;
        }
      }
    });

    const timeout = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new Error("FFmpeg render timeout exceeded"));
    }, RENDER_TIMEOUT_MS);

    proc.on("close", (code) => {
      clearTimeout(timeout);
      if (code === 0) {
        onProgress(100);
        resolve();
      } else {
        console.error("[ffmpeg] stderr:", stderrBuffer.slice(-2000));
        reject(new Error(`FFmpeg exited with code ${code}`));
      }
    });

    proc.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}
