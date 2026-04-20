export function buildColorFilter(filter: string): string | null {
  switch (filter) {
    case "warm":    return "eq=gamma_r=1.05:gamma_g=1.0:gamma_b=0.92:saturation=1.1";
    case "cool":    return "eq=gamma_r=0.92:gamma_g=0.98:gamma_b=1.08:saturation=1.05";
    case "vintage": return "curves=vintage,vignette=angle=PI/5";
    case "bw":      return "hue=s=0";
    case "vivid":   return "eq=saturation=1.4:contrast=1.1";
    case "fade":    return "eq=brightness=0.05:saturation=0.85:contrast=0.9";
    default:        return null;
  }
}
