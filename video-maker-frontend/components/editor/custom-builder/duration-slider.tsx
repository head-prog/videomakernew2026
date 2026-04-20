"use client";

interface Props {
  value: number;
  onChange: (v: number) => void;
}

export function DurationSlider({ value, onChange }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>0.5s</span>
        <span className="font-mono text-foreground font-medium">{value.toFixed(1)}s</span>
        <span>10s</span>
      </div>
      <input
        type="range"
        min={0.5} max={10} step={0.1}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-primary cursor-pointer"
      />
    </div>
  );
}
