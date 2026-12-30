/**
 * In-memory per-instance cooldown registry and per-attempt timeout helpers
 * for ChunkMaster's multi-provider AI & TTS fallback chains.
 */

const cooldownUntil = new Map<string, number>();

export interface CooldownClassification {
  ttlMs: number;
  scope: "model" | "provider";
}

function getErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === "object" && "status" in error) {
    const status = Number(error.status);
    return Number.isFinite(status) ? status : undefined;
  }
  return undefined;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message ?? "");
  }
  return String(error ?? "");
}

/**
 * Returns `true` when the given provider/model key is currently in cooldown.
 * Automatically prunes expired cooldown entries.
 */
export function isCooledDown(key: string, now = Date.now()): boolean {
  const expiresAt = cooldownUntil.get(key);
  if (expiresAt === undefined) {
    return false;
  }
  if (now >= expiresAt) {
    cooldownUntil.delete(key);
    return false;
  }
  return true;
}

/**
 * Records a cooldown period for a provider (`provider:*`) or model (`provider:model`).
 */
export function markCooldown(key: string, ttlMs: number, now = Date.now()): void {
  if (ttlMs <= 0) return;
  cooldownUntil.set(key, now + ttlMs);
}

/**
 * Classifies an upstream AI/TTS error into a cooldown TTL and scope so exhausted
 * or unauthorized providers are skipped in 0ms on subsequent requests.
 */
export function classifyProviderCooldownMs(error: unknown): CooldownClassification {
  const status = getErrorStatus(error);
  const msg = getErrorMessage(error).toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("api key") ||
    msg.includes("unauthorized") ||
    msg.includes("invalid key") ||
    msg.includes("permission_denied")
  ) {
    return { ttlMs: 10 * 60_000, scope: "provider" };
  }

  // Payload too large (e.g. Groq 8K TPM): skip for this call without penalizing shorter requests
  if (
    status === 413 ||
    msg.includes("413") ||
    msg.includes("payload too large") ||
    msg.includes("too large") ||
    msg.includes("request too large")
  ) {
    return { ttlMs: 0, scope: "model" };
  }

  if (
    status === 402 ||
    msg.includes("402") ||
    msg.includes("insufficient") ||
    msg.includes("credits") ||
    msg.includes("daily") ||
    msg.includes("per day") ||
    msg.includes("rpd") ||
    msg.includes("tpd")
  ) {
    return { ttlMs: 15 * 60_000, scope: "model" };
  }

  if (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("resource_exhausted")
  ) {
    return { ttlMs: 60_000, scope: "model" };
  }

  if (status === 404 || msg.includes("404") || msg.includes("not found")) {
    return { ttlMs: 10 * 60_000, scope: "model" };
  }

  const errName =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name ?? "").toLowerCase()
      : "";
  if (
    errName === "timeouterror" ||
    msg.includes("timed out") ||
    msg.includes("due to timeout")
  ) {
    return { ttlMs: 10_000, scope: "model" };
  }

  return { ttlMs: 30_000, scope: "model" };
}

/**
 * Builds a per-attempt AbortSignal bounded by `timeoutMs` and linked to an
 * optional caller `parentSignal`.
 */
export function createAttemptSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!parentSignal) {
    return timeoutSignal;
  }
  return AbortSignal.any([parentSignal, timeoutSignal]);
}

/**
 * Returns `true` ONLY if the caller's `parentSignal` aborted, ensuring an internal
 * per-attempt timeout cascades cleanly to the next provider instead of aborting the chain.
 */
export function isParentAbortError(
  _error: unknown,
  parentSignal?: AbortSignal
): boolean {
  return Boolean(parentSignal?.aborted);
}

/**
 * Clears all cooldown entries (used in unit tests for deterministic state).
 */
export function resetCircuitBreakerForTests(): void {
  cooldownUntil.clear();
}
