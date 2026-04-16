export type PipelineStage = "retrieval" | "synthesis" | "generation" | "delivered";

export interface TimingsMs {
  retrieval: number;
  synthesis: number;
  generation: number;
  delivered: number;
  total: number;
}

export interface RetrievedConcept {
  id: string;
  title: string;
  description: string;
  tags: string[];
  mood_category: string;
  use_case_category: string;
  frequency_profile: string;
  duration_type: string;
  distance: number;
  similarity_score: number;
}

export interface GenerateSuccessPayload {
  audio_base64: string;
  mime_type: string;
  synthesized_prompt: string;
  retrieved_concepts: RetrievedConcept[];
  timings_ms: TimingsMs;
  mood: string | null;
  use_case: string | null;
}

export interface StreamStageLine {
  type: "stage";
  stage: PipelineStage;
  status: "complete";
  duration_ms: number;
}

export interface StreamCompleteLine {
  type: "complete";
  payload: GenerateSuccessPayload;
}

export interface StreamErrorLine {
  type: "error";
  http_status: number;
  stage: string;
  elapsed_ms: number;
  message: string;
  synthesized_prompt?: string | null;
  retrieved_concepts?: RetrievedConcept[] | null;
  partial_timings_ms?: Record<string, number> | null;
}

export type NdjsonLine = StreamStageLine | StreamCompleteLine | StreamErrorLine;

export interface SuggestionItem {
  id: string;
  label: string;
  genre: string;
  prompt: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  turbopuffer: "connected" | "error";
  detail?: string | null;
}

export class ApiError extends Error {
  status?: number;
  body?: unknown;

  constructor(message: string, status?: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export class UnreachableError extends Error {
  constructor(message = "Cannot reach the server. Is the API running?") {
    super(message);
    this.name = "UnreachableError";
  }
}
