import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loadAudioFromIdb, readHistory, type HistoryEntry } from "../lib/storage";
import { usePlayback } from "../context/PlaybackContext";
import { useGeneration } from "../context/GenerationContext";

export function HistoryPage() {
  const navigate = useNavigate();
  const playback = usePlayback();
  const gen = useGeneration();
  const [rows, setRows] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    const load = () => setRows(readHistory());
    load();
    window.addEventListener("storage", load);
    window.addEventListener("cue-history-updated", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("cue-history-updated", load);
    };
  }, []);

  const playRow = async (h: HistoryEntry) => {
    if (!h.audioKey) return;
    const blob = await loadAudioFromIdb(h.audioKey);
    if (!blob) return;
    playback.loadTrackFromBase64(blob.base64, blob.mime, { title: h.query.slice(0, 80), source: "History" });
    playback.play();
  };

  const regenerate = (h: HistoryEntry) => {
    gen.setQuery(h.query);
    navigate("/search", { state: { prefill: h.query } });
  };

  if (rows.length === 0) {
    return (
      <div className="px-6 pt-12 max-w-[520px] mx-auto">
        <h1 className="text-[26px] font-bold">No history yet</h1>
        <p className="text-gray mt-3">
          Generations you run will show up here with play and re-generate shortcuts.
        </p>
      </div>
    );
  }

  return (
    <div className="px-6 pb-12 max-w-[800px] mx-auto">
      <h1 className="text-[28px] font-bold mb-6">History</h1>
      <ul className="list-none p-0 m-0">
        {rows.map((h) => (
          <li key={h.id} className="flex items-center gap-3 py-4 border-b border-border">
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[15px]">{h.query}</div>
              <div className="text-xs text-gray mt-1">{new Date(h.createdAt).toLocaleString()}</div>
            </div>
            <button
              type="button"
              disabled={!h.audioKey}
              onClick={() => void playRow(h)}
              className="px-4 py-2 rounded-full border border-border bg-elevated text-white cursor-pointer text-[13px] whitespace-nowrap disabled:opacity-40"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => regenerate(h)}
              className="px-4 py-2 rounded-full border border-border bg-elevated text-white cursor-pointer text-[13px] whitespace-nowrap"
            >
              Re-generate
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
