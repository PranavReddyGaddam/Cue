import { useCallback, useMemo, useRef } from "react";

interface WaveformPlayerProps {
  peaks: number[];
  progress: number;
  height?: number;
  onSeek?: (ratio: number) => void;
}

export function WaveformPlayer({ peaks, progress, height = 120, onSeek }: WaveformPlayerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  const bars = useMemo(() => {
    const n = peaks.length || 1;
    return peaks.map((p, i) => ({
      i,
      h: Math.max(4, p * (height - 24)),
      active: i / n <= progress,
    }));
  }, [peaks, progress, height]);

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!onSeek || !wrapRef.current) return;
      const r = wrapRef.current.getBoundingClientRect();
      onSeek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
    },
    [onSeek],
  );

  return (
    <div
      ref={wrapRef}
      onClick={onClick}
      className="flex items-end gap-[3px] px-2 py-3 bg-elevated rounded-xl border border-border"
      style={{ height, cursor: onSeek ? "pointer" : "default" }}
    >
      {bars.map((b) => (
        <div
          key={b.i}
          className="flex-1 min-w-[2px] rounded-sm transition-[background] duration-[120ms] linear"
          style={{
            height: b.h,
            background: b.active ? "var(--color-green)" : "#3a3a3a",
          }}
        />
      ))}
    </div>
  );
}

export function MiniWaveform({ peaks, height = 40 }: { peaks: number[]; height?: number }) {
  const max = Math.max(...peaks, 1e-6);
  return (
    <div className="flex items-end gap-px" style={{ height }}>
      {peaks.slice(0, 32).map((p, i) => (
        <div
          key={i}
          className="flex-1 min-w-[2px] rounded-sm bg-green opacity-85"
          style={{ height: Math.max(3, (p / max) * (height - 6)) }}
        />
      ))}
    </div>
  );
}
