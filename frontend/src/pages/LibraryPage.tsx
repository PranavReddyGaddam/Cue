import { useEffect, useState } from "react";
import { loadAudioFromIdb, readLibrary, type LibraryMeta } from "../lib/storage";
import { MiniWaveform } from "../components/WaveformPlayer";
import { computePeaks, decodeBase64ToArrayBuffer } from "../lib/audio";
import { usePlayback } from "../context/PlaybackContext";

export function LibraryPage() {
  const playback = usePlayback();
  const [items, setItems] = useState<LibraryMeta[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, number[]>>({});

  useEffect(() => {
    const load = () => setItems(readLibrary());
    load();
    window.addEventListener("storage", load);
    window.addEventListener("cue-library-updated", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("cue-library-updated", load);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, number[]> = {};
      for (const it of items) {
        const blob = await loadAudioFromIdb(it.audioKey);
        if (!blob) continue;
        try {
          const ctx = new AudioContext();
          const buf = await ctx.decodeAudioData(decodeBase64ToArrayBuffer(blob.base64));
          next[it.id] = computePeaks(buf, 32);
          void ctx.close();
        } catch {
          next[it.id] = Array.from({ length: 32 }, () => 0.3);
        }
        if (cancelled) return;
      }
      if (!cancelled) setThumbs(next);
    })();
    return () => { cancelled = true; };
  }, [items]);

  const playItem = async (it: LibraryMeta) => {
    const blob = await loadAudioFromIdb(it.audioKey);
    if (!blob) return;
    playback.loadTrackFromBase64(blob.base64, blob.mime, { title: it.title, source: "Library" });
    playback.play();
  };

  const downloadItem = async (it: LibraryMeta) => {
    const blob = await loadAudioFromIdb(it.audioKey);
    if (!blob) return;
    const ext = blob.mime.includes("wav") ? "wav" : "mp3";
    const bin = atob(blob.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const file = new Blob([bytes], { type: blob.mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = `${it.title.slice(0, 40) || "cue"}.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (items.length === 0) {
    return (
      <div className="px-6 pt-12 text-center max-w-[480px] mx-auto">
        <h1 className="text-[26px] font-bold">Your library is empty</h1>
        <p className="text-gray mt-3">
          Generate a sound and tap <strong>Add to Library</strong> to save it here.
        </p>
      </div>
    );
  }

  return (
    <div className="px-6 pb-12">
      <h1 className="text-[28px] font-bold mb-6">Library</h1>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
        {items.map((it) => (
          <article key={it.id} className="p-4 rounded-xl border border-border bg-surface">
            <MiniWaveform peaks={thumbs[it.id] ?? Array.from({ length: 32 }, () => 0.25)} />
            <h2 className="text-base font-semibold mt-3 mb-1.5">{it.title}</h2>
            <p className="text-[13px] text-gray mb-2 leading-[1.4]">{it.query}</p>
            <div className="text-[11px] text-gray mb-3">{new Date(it.createdAt).toLocaleString()}</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void playItem(it)}
                className="flex-1 px-3 py-2 rounded-full border border-border bg-elevated text-white cursor-pointer text-[13px]"
              >
                Play
              </button>
              <button
                type="button"
                onClick={() => void downloadItem(it)}
                className="flex-1 px-3 py-2 rounded-full border border-border bg-elevated text-white cursor-pointer text-[13px]"
              >
                Download
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
