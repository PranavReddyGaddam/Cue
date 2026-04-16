import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  GenerateSuccessPayload,
  PipelineStage,
  StreamErrorLine,
} from "../types/api";
import { generateSoundStreaming } from "../services/api";

export type StageStatus = "idle" | "active" | "done" | "error";

export interface GenerationContextValue {
  activeId: string | null;
  query: string;
  stageStatus: Record<PipelineStage, StageStatus>;
  result: GenerateSuccessPayload | null;
  errorMessage: string | null;
  streamError: StreamErrorLine | null;
  isLoading: boolean;
  runGeneration: (id: string, query: string) => Promise<void>;
  reset: () => void;
  setQuery: (q: string) => void;
}

const initialStages = (): Record<PipelineStage, StageStatus> => ({
  retrieval: "idle",
  synthesis: "idle",
  generation: "idle",
  delivered: "idle",
});

const GenerationContext = createContext<GenerationContextValue | null>(null);

const sessionKey = (id: string) => `cue_gen_${id}`;

export function GenerationProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stageStatus, setStageStatus] = useState(initialStages);
  const [result, setResult] = useState<GenerateSuccessPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<StreamErrorLine | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const reset = useCallback(() => {
    setActiveId(null);
    setStageStatus(initialStages());
    setResult(null);
    setErrorMessage(null);
    setStreamError(null);
    setIsLoading(false);
  }, []);

  const runGeneration = useCallback(async (id: string, q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;

    setActiveId(id);
    setQuery(trimmed);
    setResult(null);
    setErrorMessage(null);
    setStreamError(null);
    setIsLoading(true);
    setStageStatus({
      retrieval: "active",
      synthesis: "idle",
      generation: "idle",
      delivered: "idle",
    });

    try {
      sessionStorage.setItem(
        sessionKey(id),
        JSON.stringify({ query: trimmed, status: "loading" }),
      );
    } catch {
      /* ignore */
    }

    try {
      await generateSoundStreaming(trimmed, {
        onStageComplete: (stage) => {
          setStageStatus((prev) => {
            const order: PipelineStage[] = [
              "retrieval",
              "synthesis",
              "generation",
              "delivered",
            ];
            const next = { ...prev };
            next[stage] = "done";
            const idx = order.indexOf(stage);
            if (idx >= 0 && idx < order.length - 1) {
              const nx = order[idx + 1];
              if (next[nx] !== "done") next[nx] = "active";
            }
            return next;
          });
        },
        onComplete: (payload) => {
          setResult(payload);
          setIsLoading(false);
          setStageStatus({
            retrieval: "done",
            synthesis: "done",
            generation: "done",
            delivered: "done",
          });
          try {
            sessionStorage.setItem(
              sessionKey(id),
              JSON.stringify({
                query: trimmed,
                status: "success",
                payload,
              }),
            );
          } catch {
            /* ignore */
          }
        },
        onStreamError: (err) => {
          setStreamError(err);
          setErrorMessage(err.message);
          setIsLoading(false);
          setStageStatus((prev) => ({
            ...prev,
            generation: "error",
            delivered: "error",
          }));
          try {
            sessionStorage.setItem(
              sessionKey(id),
              JSON.stringify({
                query: trimmed,
                status: "error",
                streamError: err,
              }),
            );
          } catch {
            /* ignore */
          }
        },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      setErrorMessage(msg);
      setIsLoading(false);
      setStageStatus({
        retrieval: "error",
        synthesis: "error",
        generation: "error",
        delivered: "error",
      });
      try {
        sessionStorage.setItem(
          sessionKey(id),
          JSON.stringify({ query: trimmed, status: "error", message: msg }),
        );
      } catch {
        /* ignore */
      }
    }
  }, []);

  const value = useMemo<GenerationContextValue>(
    () => ({
      activeId,
      query,
      stageStatus,
      result,
      errorMessage,
      streamError,
      isLoading,
      runGeneration,
      reset,
      setQuery,
    }),
    [
      activeId,
      query,
      stageStatus,
      result,
      errorMessage,
      streamError,
      isLoading,
      runGeneration,
      reset,
      setQuery,
    ],
  );

  return (
    <GenerationContext.Provider value={value}>
      {children}
    </GenerationContext.Provider>
  );
}

export function useGeneration() {
  const ctx = useContext(GenerationContext);
  if (!ctx) throw new Error("useGeneration outside GenerationProvider");
  return ctx;
}

export function readSessionGeneration(id: string): unknown {
  try {
    const raw = sessionStorage.getItem(sessionKey(id));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
