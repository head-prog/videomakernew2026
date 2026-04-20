export function buildAudioMix(
  musicInputIndex: number | null,
  clipAudioIndices: number[],
  totalDuration: number
): { filters: string[]; audioMap: string } {
  const filters: string[] = [];

  if (musicInputIndex === null) {
    // No music — silence
    filters.push(`aevalsrc=0:d=${totalDuration}[aout]`);
    return { filters, audioMap: "[aout]" };
  }

  if (clipAudioIndices.length > 0) {
    // Mix clip audio + music bed
    const clipMixes = clipAudioIndices.map((idx, i) => {
      filters.push(`[${idx}:a]aformat=sample_rates=44100:channel_layouts=stereo[ca${i}]`);
      return `[ca${i}]`;
    });
    filters.push(
      `${clipMixes.join("")}concat=n=${clipMixes.length}:v=0:a=1[clipaudio]`,
      `[${musicInputIndex}:a]aformat=sample_rates=44100:channel_layouts=stereo,` +
        `atrim=duration=${totalDuration},volume=0.25[musicbed]`,
      `[clipaudio][musicbed]amix=inputs=2:duration=first[aout]`
    );
  } else {
    filters.push(
      `[${musicInputIndex}:a]aformat=sample_rates=44100:channel_layouts=stereo,` +
        `atrim=duration=${totalDuration},afade=t=out:st=${totalDuration - 2}:d=2[aout]`
    );
  }

  return { filters, audioMap: "[aout]" };
}
