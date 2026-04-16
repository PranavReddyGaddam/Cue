import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSuggestions } from "../services/api";
import type { SuggestionItem } from "../types/api";
import { UnreachableError } from "../types/api";
import { pushRecentSearch } from "../lib/storage";

export function LandingPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getSuggestions();
        if (!cancelled) setSuggestions(s);
      } catch (e) {
        if (!cancelled)
          setLoadErr(e instanceof UnreachableError ? e.message : "Could not load suggestions.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    const id = crypto.randomUUID();
    pushRecentSearch(q);
    try { localStorage.setItem(`cue_query_${id}`, q); } catch { /* ignore */ }
    try { sessionStorage.setItem(`cue_gen_${id}`, JSON.stringify({ query: q, status: "pending" })); }
    catch { /* ignore */ }
    navigate(`/result/${id}`, { state: { query: q } });
  };

  return (
    <div
      className="relative flex flex-col items-center justify-center overflow-hidden px-6 pb-12"
      style={{ minHeight: "calc(100vh - var(--playback-height))" }}
    >
      {/* Ambient glow */}
      <div
        aria-hidden
        className="absolute w-[480px] h-[300px] left-1/2 top-1/4 -translate-x-1/2 rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(ellipse, rgba(29,186,85,0.22) 0%, transparent 68%)",
          filter: "blur(36px)",
        }}
      />

      <div className="relative max-w-[1000px] w-full text-center">
        <h1 className="text-[clamp(2rem,6vw,3.6rem)]  leading-[1.15] mb-5 tracking-tight">
          Describe any sound.
          <br />
          Generate it instantly.
        </h1>

        <p className="text-muted text-base leading-relaxed mb-7 mx-auto max-w-[840px]">
          Cue uses turbopuffer&apos;s semantic vector search to find the richest sound concepts,
          then generates original audio with ElevenLabs.
        </p>

        {loadErr && (
          <p className="text-[#e57373] text-sm mb-4">{loadErr}</p>
        )}

        {/* Search input */}
        <div className="relative w-full max-w-[800px] mx-auto mb-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder='Try "tension building in a haunted hospital corridor..."'
            className="w-full h-20 pl-5 pr-[56px] rounded-[10px] border border-border/60 bg-elevated text-white text-sm outline-none"
          />
          <button
            type="button"
            onClick={submit}
            aria-label="Generate sound"
            className={[
              "absolute right-1.5 top-1/2 -translate-y-1/2 w-[34px] h-[34px] rounded-[7px]",
              "border-none flex items-center justify-center flex-shrink-0",
              "transition-[background,color] duration-[150ms]",
              query.trim()
                ? "bg-green text-black cursor-pointer"
                : "bg-white/[0.08] text-white/30 cursor-default",
            ].join(" ")}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="7.5" x2="12" y2="7.5" />
              <polyline points="8.5,3.5 12,7.5 8.5,11.5" />
            </svg>
          </button>
        </div>

        {/* Suggestion chips */}
        <div className="flex flex-wrap gap-2.5 justify-center mt-5">
          {suggestions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setQuery(s.prompt)}
              className="px-3.5 py-1.5 rounded-full border border-border bg-chip text-gray/65 text-xs cursor-pointer"
            >
              {s.label}
            </button>
          ))}
        </div>

      </div>
    </div>
  );
}
