import { createAttemptSignal } from "./ai-circuit-breaker";

export interface OpenAiCompatChatParams {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  prompt: string;
  responseMimeType?: string;
  supportsJsonMode?: boolean;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
  extraHeaders?: Record<string, string>;
}

interface OpenAiCompatCompletionResponse {
  model?: unknown;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
}

interface TranscriptionResponse {
  text?: unknown;
}

const JSON_SYSTEM_INSTRUCTION =
  "You are a helpful assistant. You MUST respond with ONLY a valid raw JSON object. Do NOT wrap it in markdown code blocks. Do NOT include any text before or after the JSON. Your entire response must be parseable by JSON.parse().";

const DEFAULT_SYSTEM_INSTRUCTION =
  "You are a helpful, accurate language learning assistant.";

/**
 * Calls any OpenAI-compatible `/chat/completions` provider (Cerebras, Groq,
 * Mistral, Cloudflare Workers AI) using native `fetch` with per-attempt timeouts.
 */
export async function callOpenAiCompatibleChat(
  params: OpenAiCompatChatParams
): Promise<{ text: string; model: string }> {
  if (params.abortSignal?.aborted) {
    throw params.abortSignal.reason ?? new DOMException("Aborted", "AbortError");
  }

  const wantsJson = params.responseMimeType === "application/json";
  const includeResponseFormat = wantsJson && params.supportsJsonMode !== false;

  const payload: Record<string, unknown> = {
    model: params.model,
    messages: [
      {
        role: "system",
        content: wantsJson ? JSON_SYSTEM_INSTRUCTION : DEFAULT_SYSTEM_INSTRUCTION,
      },
      {
        role: "user",
        content: params.prompt,
      },
    ],
  };

  if (includeResponseFormat) {
    payload.response_format = { type: "json_object" };
  }

  const attemptSignal = createAttemptSignal(
    params.abortSignal,
    params.timeoutMs ?? 10_000
  );

  const res = await fetch(params.baseUrl, {
    method: "POST",
    signal: attemptSignal,
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
      ...params.extraHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    const err = new Error(
      `${params.providerName} API responded with status ${res.status}: ${errorText}`
    );
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }

  const data = (await res.json()) as OpenAiCompatCompletionResponse;
  const text = data.choices?.[0]?.message?.content;

  if (typeof text !== "string" || !text) {
    throw new Error(`${params.providerName} returned empty completions content`);
  }

  return {
    text,
    model: typeof data.model === "string" && data.model ? data.model : params.model,
  };
}

/**
 * Transcribes spoken audio using Groq's free-tier Whisper endpoint so downstream
 * text-only LLM providers can still evaluate speaking submissions.
 */
export async function transcribeAudioWithGroq(
  audioBase64: string,
  format: string,
  mimeType: string,
  abortSignal?: AbortSignal,
  timeoutMs = 15_000
): Promise<string> {
  if (abortSignal?.aborted) {
    throw abortSignal.reason ?? new DOMException("Aborted", "AbortError");
  }

  const groqApiKey = process.env.GROQ_API_KEY?.trim();
  if (!groqApiKey) {
    throw new Error("GROQ_API_KEY is not configured in environment variables");
  }

  const model =
    process.env.GROQ_TRANSCRIPTION_MODEL?.trim() || "whisper-large-v3-turbo";

  const buffer = Buffer.from(audioBase64, "base64");
  const blob = new Blob([buffer], { type: mimeType });

  const formData = new FormData();
  formData.append("file", blob, `audio.${format}`);
  formData.append("model", model);

  const attemptSignal = createAttemptSignal(abortSignal, timeoutMs);

  const res = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      signal: attemptSignal,
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: formData,
    }
  );

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    const err = new Error(
      `Groq Transcription API responded with status ${res.status}: ${errorText}`
    );
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }

  const data = (await res.json()) as TranscriptionResponse;
  const text = data.text;

  if (typeof text !== "string" || !text) {
    throw new Error(
      "Groq transcription response did not contain text content"
    );
  }

  return text;
}
