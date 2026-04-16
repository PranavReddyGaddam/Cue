import type {
  GenerateSuccessPayload,
  HealthResponse,
  NdjsonLine,
  PipelineStage,
  StreamErrorLine,
  SuggestionItem,
} from "../types/api";
import { ApiError, UnreachableError } from "../types/api";

const base = () =>
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "";

export async function getHealth(): Promise<HealthResponse> {
  const url = `${base()}/api/health`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new ApiError(`Health check failed (${res.status})`, res.status);
    }
    return (await res.json()) as HealthResponse;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new UnreachableError();
  }
}

export async function getSuggestions(): Promise<SuggestionItem[]> {
  const url = `${base()}/api/suggestions`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new ApiError(`Suggestions failed (${res.status})`, res.status);
    }
    return (await res.json()) as SuggestionItem[];
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new UnreachableError();
  }
}

export interface GenerateStreamHandlers {
  onStageComplete?: (stage: PipelineStage, durationMs: number) => void;
  onComplete?: (payload: GenerateSuccessPayload) => void;
  onStreamError?: (err: StreamErrorLine) => void;
}

export async function generateSoundStreaming(
  query: string,
  handlers: GenerateStreamHandlers,
): Promise<void> {
  const url = `${base()}/api/generate`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
  } catch {
    throw new UnreachableError();
  }

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const j = await res.json();
      if (typeof j?.detail === "string") detail = j.detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(detail || `Request failed (${res.status})`, res.status);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new ApiError("No response body", res.status);
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const processLine = (line: string) => {
    const t = line.trim();
    if (!t) return;
    let obj: NdjsonLine;
    try {
      obj = JSON.parse(t) as NdjsonLine;
    } catch {
      return;
    }
    if (obj.type === "stage" && obj.status === "complete") {
      handlers.onStageComplete?.(obj.stage, obj.duration_ms);
    } else if (obj.type === "complete") {
      finished = true;
      handlers.onComplete?.(obj.payload);
    } else if (obj.type === "error") {
      finished = true;
      handlers.onStreamError?.(obj);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const p of parts) processLine(p);
  }
  if (buffer.trim()) processLine(buffer);
  if (!finished) {
    throw new ApiError("Stream ended without a complete result");
  }
}
