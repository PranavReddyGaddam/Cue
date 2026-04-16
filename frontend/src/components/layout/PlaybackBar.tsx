import { usePlayback } from "../../context/PlaybackContext";

function formatTime(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function PlaybackBar() {
  const { nowPlaying, isPlaying, currentTime, duration, volume, play, pause, seek, setVolume } =
    usePlayback();

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer
      className="fixed right-0 bottom-0 h-16 bg-playback border-t border-playback-border z-[15] grid items-center px-3 gap-4 transition-[left] duration-[180ms] ease-out"
      style={{
        left: "var(--sidebar-current-width)",
        gridTemplateColumns: "1fr minmax(200px, 480px) 1fr",
      }}
    >
      {/* Track info */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded shrink-0 flex items-center justify-center bg-album text-green font-bold text-lg"
          style={{ opacity: nowPlaying ? 1 : 0.35 }}
          aria-hidden
        >
          ~
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-xs truncate">
            {nowPlaying?.title ?? "Nothing playing"}
          </div>
          <div className="text-[11px] text-muted truncate">
            {nowPlaying?.source ?? "Cue"}
          </div>
        </div>
      </div>

      {/* Controls + scrubber */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => (isPlaying ? pause() : play())}
          disabled={!nowPlaying}
          className="w-8 h-8 rounded-full border-none bg-white text-black flex items-center justify-center text-xs"
          style={{ cursor: nowPlaying ? "pointer" : "not-allowed" }}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
              <rect x="1" y="0" width="3" height="10" rx="1" />
              <rect x="6" y="0" width="3" height="10" rx="1" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
              <polygon points="1,0 10,5 1,10" />
            </svg>
          )}
        </button>

        <div className="w-full flex items-center gap-2">
          <span className="text-[10px] text-gray/60 w-8">{formatTime(currentTime)}</span>
          <div
            role="slider"
            tabIndex={0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            onKeyDown={(e) => {
              if (!duration) return;
              if (e.key === "ArrowRight") seek(Math.min(duration, currentTime + 5));
              if (e.key === "ArrowLeft") seek(Math.max(0, currentTime - 5));
            }}
            onClick={(ev) => {
              const r = ev.currentTarget.getBoundingClientRect();
              seek(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (duration || 0));
            }}
            className="relative flex-1 h-[3px] rounded-sm bg-white/20"
            style={{ cursor: duration ? "pointer" : "default" }}
          >
            <div className="h-full rounded-sm bg-green" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] text-gray/60 w-8 text-right">{formatTime(duration)}</span>
        </div>
      </div>

      {/* Volume */}
      <div className="flex justify-end items-center gap-2">
        <span className="text-[10px] text-gray/60">Vol</span>
        <div className="relative w-20 h-4">
          <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[3px] rounded-sm bg-white/20">
            <div className="h-full rounded-sm bg-green" style={{ width: `${volume * 100}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="absolute inset-0 w-full opacity-0 cursor-pointer m-0"
          />
        </div>
      </div>
    </footer>
  );
}
