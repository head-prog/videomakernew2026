export function parseFFmpegProgress(line: string, totalDuration: number): number | null {
  const match = line.match(/time=(\d+):(\d+):(\d+\.\d+)/);
  if (!match) return null;
  const [, h, m, s] = match;
  const current = parseInt(h) * 3600 + parseInt(m) * 60 + parseFloat(s);
  return Math.min(100, (current / totalDuration) * 100);
}
