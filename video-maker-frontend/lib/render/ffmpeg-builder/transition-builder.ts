interface ClipTransition {
  duration: number;
  transition_out: string;
  transition_duration: number;
}

export function buildTransitionChain(clips: ClipTransition[]): { filters: string; totalDuration: number } {
  if (clips.length === 0) return { filters: "", totalDuration: 0 };
  if (clips.length === 1) return { filters: `[v0]copy[vout]`, totalDuration: clips[0].duration };

  const filters: string[] = [];
  let offset = clips[0].duration - clips[0].transition_duration;
  let prev = "v0";
  let totalDuration = clips[0].duration;

  for (let i = 1; i < clips.length; i++) {
    const outLabel = i === clips.length - 1 ? "vout" : `x${i}`;
    const td = clips[i - 1].transition_duration;
    const xfade = clips[i - 1].transition_out || "fade";

    filters.push(
      `[${prev}][v${i}]xfade=transition=${xfade}:duration=${td}:offset=${offset.toFixed(3)}[${outLabel}]`
    );

    offset += clips[i].duration - clips[i].transition_duration;
    totalDuration += clips[i].duration - td;
    prev = outLabel;
  }

  return { filters: filters.join(";"), totalDuration: Math.max(totalDuration, 0.1) };
}
