import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { WaveformPlayer } from "../components/WaveformPlayer";
import { useGeneration, readSessionGeneration } from "../context/GenerationContext";
import { usePlayback } from "../context/PlaybackContext";
import { computePeaks, decodeToAudioBuffer } from "../lib/audio";
import { addLibraryItem, appendHistory, audioKeyFor, saveAudioToIdb } from "../lib/storage";
import { getSuggestions } from "../services/api";
import type { GenerateSuccessPayload, SuggestionItem } from "../types/api";

function extForMime(m: string) { return m.includes("wav") ? "wav" : "mp3"; }
function formatMs(ms: number) { return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`; }

// Persist just the query string to localStorage so refresh always works
function saveQueryLocally(id: string, query: string) {
  try { localStorage.setItem(`cue_query_${id}`, query); } catch { /* ignore */ }
}
function loadQueryLocally(id: string): string {
  try { return localStorage.getItem(`cue_query_${id}`) ?? ""; } catch { return ""; }
}

const STAGE_ORDER = ["retrieval", "synthesis", "generation", "delivered"] as const;
type Stage = typeof STAGE_ORDER[number];

const STAGE_LABEL: Record<Stage, string> = {
  retrieval:  "Retrieve",
  synthesis:  "Synthesize",
  generation: "Generate",
  delivered:  "Deliver",
};

const STAGE_MESSAGE: Record<Stage, string> = {
  retrieval:  "Finding the best sound concepts...",
  synthesis:  "Crafting your generation prompt...",
  generation: "Generating audio with ElevenLabs...",
  delivered:  "Finalizing your sound...",
};

const btnPrimary   = "px-5 py-3 rounded-full border-none bg-green text-black font-bold cursor-pointer text-sm";
const btnSecondary = "px-[18px] py-3 rounded-full border border-border bg-elevated text-white cursor-pointer text-sm";
const btnCtrl      = "px-3 py-1.5 rounded-lg border border-border bg-elevated text-white cursor-pointer text-xs";

// ── Loading screen ────────────────────────────────────────────────────────────

function LoadingScreen({ stageStatus }: { stageStatus: Record<Stage, string> }) {
  const activeStage: Stage =
    STAGE_ORDER.find((s) => stageStatus[s] === "active") ??
    STAGE_ORDER.find((s) => stageStatus[s] === "idle") ??
    "retrieval";

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-6 select-none">
      {/* Animated bars */}
      <div className="flex items-end gap-[3px] h-10 mb-10">
        {[0.4, 0.7, 1, 0.6, 0.85, 0.5, 0.9].map((scale, i) => (
          <div
            key={i}
            className="w-[3px] rounded-full bg-green"
            style={{
              height: `${scale * 100}%`,
              animation: `barPulse 1.1s ease-in-out ${i * 0.13}s infinite alternate`,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes barPulse {
          from { transform: scaleY(0.3); opacity: 0.4; }
          to   { transform: scaleY(1);   opacity: 1;   }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Current stage message */}
      <p
        key={activeStage}
        className="text-white text-[17px] font-medium mb-1 text-center"
        style={{ animation: "fadeIn 0.3s ease-out" }}
      >
        {STAGE_MESSAGE[activeStage]}
      </p>
      <p className="text-faint text-sm mb-12 text-center">This usually takes 10–30 seconds</p>

      {/* Stage pipeline */}
      <div className="flex items-center gap-0 w-full max-w-sm">
        {STAGE_ORDER.map((stage, i) => {
          const status = stageStatus[stage];
          const done   = status === "done";
          const active = status === "active";
          const last   = i === STAGE_ORDER.length - 1;

          return (
            <div key={stage} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                {/* Dot */}
                <div
                  className={[
                    "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300",
                    done   ? "bg-green border-green"            : "",
                    active ? "border-green bg-transparent"      : "",
                    !done && !active ? "border-border bg-transparent" : "",
                  ].join(" ")}
                  style={active ? { boxShadow: "0 0 0 4px rgba(29,186,85,0.15)" } : {}}
                >
                  {done && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="1.5,5 4,7.5 8.5,2.5" />
                    </svg>
                  )}
                  {active && (
                    <div className="w-2 h-2 rounded-full bg-green" style={{ animation: "barPulse 0.8s ease-in-out infinite alternate" }} />
                  )}
                </div>
                {/* Label */}
                <span className={`text-[10px] font-medium ${done || active ? "text-green" : "text-faint"}`}>
                  {STAGE_LABEL[stage]}
                </span>
              </div>
              {/* Connector */}
              {!last && (
                <div className="flex-1 h-[1.5px] mx-1 mb-5 rounded-full transition-all duration-500"
                  style={{ background: done ? "var(--color-green)" : "var(--color-border)" }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function ResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { query?: string } | null;
  const gen = useGeneration();
  const playback = usePlayback();

  const [restored, setRestored] = useState<GenerateSuccessPayload | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [variations, setVariations] = useState<SuggestionItem[]>([]);
  const ranRef = useRef<string | null>(null);
  const historySynced = useRef(false);
  const trackLoadedRef = useRef<string | null>(null); // tracks which payload we've loaded

  const resolvedQuery = useMemo(() => {
    if (state?.query) {
      if (id) saveQueryLocally(id, state.query);
      return state.query;
    }
    if (!id) return "";
    const raw = readSessionGeneration(id) as { query?: string } | null;
    if (raw?.query) return raw.query;
    // Fallback: localStorage survives hard refresh
    return loadQueryLocally(id);
  }, [id, state]);

  useEffect(() => {
    void getSuggestions()
      .then((s) => setVariations(s.slice(0, 4)))
      .catch(() => setVariations([]));
  }, []);

  useEffect(() => {
    if (!id) return;
    const sess = readSessionGeneration(id) as { status?: string; payload?: GenerateSuccessPayload } | null;
    if (sess?.status === "success" && sess.payload) setRestored(sess.payload);
  }, [id]);

  useEffect(() => {
    if (!id || !resolvedQuery.trim()) return;
    const sess = readSessionGeneration(id) as { status?: string } | null;
    if (sess?.status === "success") return;
    if (ranRef.current === id) return;
    ranRef.current = id;
    void gen.runGeneration(id, resolvedQuery);
  }, [id, resolvedQuery, gen]);

  const payload = gen.result ?? restored;
  const loading  = gen.isLoading && !payload;
  const err      = gen.errorMessage;
  const streamErr = gen.streamError;

  useEffect(() => {
    if (!payload?.audio_base64) return;
    const ctx = new AudioContext();
    let cancelled = false;
    void decodeToAudioBuffer(ctx, payload.audio_base64).then((buf) => {
      if (!cancelled) setPeaks(computePeaks(buf, 72));
      void ctx.close();
    });
    return () => { cancelled = true; void ctx.close(); };
  }, [payload?.audio_base64]);

  useEffect(() => {
    if (!payload || !id || !resolvedQuery || historySynced.current) return;
    historySynced.current = true;
    const key = audioKeyFor("history", id);
    void saveAudioToIdb(key, payload.audio_base64, payload.mime_type);
    appendHistory({ id, query: resolvedQuery, createdAt: Date.now(), synthesizedPrompt: payload.synthesized_prompt, audioKey: key, mimeType: payload.mime_type });
  }, [payload, id, resolvedQuery]);

  // Stable loadTrackFromBase64 (useCallback with [] deps) — safe to use directly
  const { loadTrackFromBase64 } = playback;
  useEffect(() => {
    if (!payload || !id) return;
    // Only load once per payload (identified by a slice of base64)
    const fingerprint = payload.audio_base64.slice(0, 32);
    if (trackLoadedRef.current === fingerprint) return;
    trackLoadedRef.current = fingerprint;
    loadTrackFromBase64(payload.audio_base64, payload.mime_type, {
      title: resolvedQuery.slice(0, 80) || "Generated sound",
      source: "Generated via ElevenLabs",
    });
  }, [payload, id, resolvedQuery, loadTrackFromBase64]);

  const progress = playback.duration > 0 ? playback.currentTime / playback.duration : 0;

  const download = () => {
    if (!payload) return;
    const ext = extForMime(payload.mime_type);
    const bin = atob(payload.audio_base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: payload.mime_type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cue-${id?.slice(0, 8) ?? "sound"}.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const addLibrary = async () => {
    if (!payload || !id) return;
    const key = audioKeyFor("library", id);
    await saveAudioToIdb(key, payload.audio_base64, payload.mime_type);
    addLibraryItem({ id, title: resolvedQuery.slice(0, 60) || "Sound", query: resolvedQuery, createdAt: Date.now(), audioKey: key, mimeType: payload.mime_type, mood: payload.mood ?? undefined, useCase: payload.use_case ?? undefined, durationSec: playback.duration || undefined });
  };

  const share = async () => {
    if (!payload) return;
    const ext = extForMime(payload.mime_type);
    const bin = atob(payload.audio_base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], `cue.${ext}`, { type: payload.mime_type });
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "Cue sound", text: resolvedQuery, files: [file] });
        return;
      }
    } catch { /* fall through */ }
    await navigator.clipboard.writeText(resolvedQuery);
  };

  const regenerate = () => {
    if (!id) return;
    const q = resolvedQuery;
    ranRef.current = null;
    historySynced.current = false;
    trackLoadedRef.current = null;
    gen.reset();
    setRestored(null);
    try { sessionStorage.setItem(`cue_gen_${id}`, JSON.stringify({ query: q, status: "pending" })); }
    catch { /* ignore */ }
    void gen.runGeneration(id, q);
  };

  if (!id) return <p className="p-6">Invalid result link.</p>;

  if (!resolvedQuery.trim()) {
    return (
      <div className="p-6 max-w-[480px]">
        <p className="text-muted mb-4">Missing query — please start a new search.</p>
        <button type="button" onClick={() => navigate("/search")} className={btnSecondary}>
          Go to search
        </button>
      </div>
    );
  }

  if (loading) {
    return <LoadingScreen stageStatus={gen.stageStatus as Record<Stage, string>} />;
  }

  if (err || streamErr) {
    const synth = streamErr?.synthesized_prompt;
    return (
      <div className="p-6 max-w-[560px] mx-auto">
        <h2 className="text-[#e57373]">Something went wrong</h2>
        <p className="text-gray">{err ?? streamErr?.message}</p>
        {synth && (
          <div className="mt-4 p-4 bg-surface rounded-xl text-sm text-gray">
            <strong className="text-white">Synthesized prompt</strong>
            <p className="mt-2 whitespace-pre-wrap">{synth}</p>
          </div>
        )}
        <div className="flex gap-3 mt-6">
          <button type="button" onClick={regenerate} className={btnPrimary}>Try again</button>
          <button type="button" onClick={() => navigate("/search")} className={btnSecondary}>Back to search</button>
        </div>
      </div>
    );
  }

  if (!payload) return <p className="p-6">No result data.</p>;

  const t = payload.timings_ms;

  return (
    <div className="max-w-[720px] mx-auto px-6 pb-12">
      <div className="inline-block px-3 py-1 rounded-full bg-green/20 text-green text-xs font-semibold mb-3">
        Generated successfully
      </div>
      <h1 className="text-[28px] font-bold mb-2">Your sound is ready.</h1>
      <p className="text-gray text-base mb-6">{resolvedQuery}</p>

      <div className="relative">
        <WaveformPlayer
          peaks={peaks.length ? peaks : Array.from({ length: 72 }, () => 0.2)}
          progress={progress}
          height={140}
          onSeek={(r) => playback.seek(r * (playback.duration || 0))}
        />
        <div
          className="absolute bottom-6 w-2.5 h-2.5 rounded-full bg-white border-2 border-green -translate-x-1/2 pointer-events-none"
          style={{ left: `${progress * 100}%` }}
        />
      </div>

      <div className="flex justify-between mt-2 text-xs text-gray">
        <span>
          {playback.duration > 0
            ? `${Math.floor(playback.currentTime)}s / ${Math.floor(playback.duration)}s`
            : "-"}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={() => playback.play()} className={btnCtrl}>Play</button>
          <button type="button" onClick={() => playback.pause()} className={btnCtrl}>Pause</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-5">
        {[
          ["Duration", `${Math.round(playback.duration || 0)}s`],
          ["Format", extForMime(payload.mime_type).toUpperCase()],
          ["Mood", payload.mood ?? "-"],
          ["Use case", payload.use_case ?? "-"],
        ].map(([k, v]) => (
          <span key={k} className="px-3 py-1.5 rounded-full bg-surface border border-border text-xs text-gray">
            <strong className="text-white">{k}:</strong> {v}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap gap-2.5 mt-6">
        <button type="button" onClick={download} className={btnPrimary}>
          Download {extForMime(payload.mime_type).toUpperCase()}
        </button>
        <button type="button" onClick={() => void addLibrary()} className={btnSecondary}>Add to Library</button>
        <button type="button" onClick={regenerate} className={btnSecondary}>Regenerate</button>
        <button type="button" onClick={() => void share()} className={btnSecondary}>Share</button>
      </div>

      <section className="mt-8">
        <h3 className="text-base font-semibold">Try a variation</h3>
        <div className="flex flex-wrap gap-2 mt-3">
          {variations.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => navigate("/search", { state: { prefill: v.prompt } })}
              className="px-3.5 py-2 rounded-full border border-border bg-surface text-gray cursor-pointer text-[13px]"
            >
              {v.label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-10 p-4 rounded-xl border border-border bg-surface">
        <button
          type="button"
          onClick={() => setDetailsOpen(!detailsOpen)}
          className="w-full flex justify-between items-center bg-transparent border-none text-white font-semibold cursor-pointer text-[15px]"
        >
          <span>How this was generated</span>
          <span className="text-gray text-sm">{detailsOpen ? "Hide" : "Details"}</span>
        </button>
        <p className="text-xs text-gray mt-2">
          Trace: retrieval {formatMs(t.retrieval)} · synthesis {formatMs(t.synthesis)} ·
          generation {formatMs(t.generation)} · delivered {formatMs(t.delivered)} · total {formatMs(t.total)}
        </p>
        {detailsOpen && (
          <ul className="list-none p-0 mt-4">
            {payload.retrieved_concepts.map((c) => (
              <li key={c.id} className="py-3 border-t border-border text-[13px]">
                <div className="font-semibold">
                  {c.title}{" "}
                  <span className="text-green font-medium">({c.similarity_score.toFixed(3)})</span>
                </div>
                <div className="text-gray mt-1">{c.description}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
