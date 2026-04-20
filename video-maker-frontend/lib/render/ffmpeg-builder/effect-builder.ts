export function buildEffectFilter(effect: string, duration: number, w: number, h: number): string | null {
  const frames = Math.round(duration * 30);
  switch (effect) {
    case "zoom-in":
      return `zoompan=z='min(zoom+0.0015,1.3)':d=${frames}:s=${w}x${h}:fps=30`;
    case "zoom-out":
      return `zoompan=z='if(lte(zoom,1.0),1.3,max(1.001,zoom-0.0015))':d=${frames}:s=${w}x${h}:fps=30`;
    case "pan-left":
      return `zoompan=z=1.2:x='iw-(iw/zoom)-((iw-(iw/zoom))*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30`;
    case "pan-right":
      return `zoompan=z=1.2:x='((iw-(iw/zoom))*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30`;
    case "ken-burns":
      return `zoompan=z='min(zoom+0.0008,1.2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+((ih/zoom/2)*0.1*sin(on/30))':d=${frames}:s=${w}x${h}:fps=30`;
    default:
      return null;
  }
}
