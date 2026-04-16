import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getSuggestions } from "../services/api";
import type { SuggestionItem } from "../types/api";
import { pushRecentSearch, readRecentSearches } from "../lib/storage";

const GENRES = ["All", "Horror", "Nature", "Sci‑Fi", "Fantasy", "Industrial", "Urban", "Weather", "Interior"] as const;

export function SearchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const initialQ = params.get("q") ?? "";

  const [query, setQuery] = useState(initialQ);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [genre, setGenre] = useState<string>("All");

  useEffect(() => { setQuery(initialQ); }, [initialQ]);

  useEffect(() => {
    const st = location.state as { prefill?: string } | null;
    if (st?.prefill) setQuery(st.prefill);
  }, [location.state]);

  useEffect(() => {
    void getSuggestions().then(setSuggestions).catch(() => setSuggestions([]));
  }, []);

  const filtered = useMemo(
    () => genre === "All" ? suggestions : suggestions.filter((s) => s.genre === genre),
    [suggestions, genre],
  );
  const forYou = filtered.slice(0, 3);
  const recent = readRecentSearches().slice(0, 3);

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
    <div className="max-w-[720px] mx-auto px-6 pb-32">
      <h1 className="text-[28px] font-bold mb-2">What sound do you need?</h1>
      <p className="text-muted text-base leading-[1.5] mb-6 max-w-[700px]">
        Describe in plain language — the more detail, the better the generation.
      </p>

      {/* Search input */}
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder="Describe the sound you need…"
        className="w-full px-5 py-5 rounded-full border-2 border-green bg-surface text-white text-lg outline-none"
        style={{ boxShadow: "0 0 24px rgba(29,186,85,0.2)" }}
      />

      {/* Genre pills */}
      <div className="flex flex-wrap gap-2 mt-4">
        {GENRES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGenre(g)}
            className={[
              "px-3.5 py-2 rounded-full border text-[13px] cursor-pointer",
              genre === g
                ? "border-green bg-green/15 text-white"
                : "border-border bg-surface text-gray",
            ].join(" ")}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Recent searches */}
      <section className="mt-8">
        <h2 className="text-sm font-semibold text-gray">Recent searches</h2>
        <ul className="list-none p-0 mt-3">
          {recent.length === 0 && <li className="text-gray text-sm">None yet</li>}
          {recent.map((r) => (
            <li key={r}>
              <button
                type="button"
                onClick={() => setQuery(r)}
                className="w-full flex items-center justify-between py-3 border-none border-b border-border bg-transparent text-white cursor-pointer text-[15px] text-left"
              >
                <span>{r}</span>
                <span className="text-green">→</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Suggestions */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold mb-3">Suggested for you</h2>
        <div className="grid gap-3">
          {forYou.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setQuery(s.prompt)}
              className="text-left p-4 rounded-xl border border-border bg-surface text-white cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-green uppercase">{s.genre}</span>
              <div className="mt-2 text-sm text-gray">{s.prompt}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Fixed CTA */}
      <div
        className="fixed right-6 z-10"
        style={{
          left: "calc(var(--sidebar-current-width) + 24px)",
          bottom: "calc(var(--playback-height) + 20px)",
        }}
      >
        <button
          type="button"
          onClick={submit}
          className="w-full max-w-[720px] mx-auto block px-6 py-4 rounded-full border-none bg-green text-black font-bold text-base cursor-pointer"
          style={{ boxShadow: "0 8px 24px rgba(29,185,84,0.3)" }}
        >
          Search &amp; Generate Sound
        </button>
      </div>
    </div>
  );
}
