import { createSupabaseServerClient } from "@/lib/supabase/server";

const memoryBuckets = new Map<string, number[]>();

/**
 * In-memory fallback rate limiter (per server instance) + PostgreSQL RPC rate limiter.
 */
export function checkMemoryRateLimit(key: string, windowMs: number, maxAttempts: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (memoryBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (timestamps.length >= maxAttempts) {
    memoryBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  memoryBuckets.set(key, timestamps);
  return true;
}

export async function enforceServerRateLimit(
  actionKey: string,
  windowSeconds: number,
  maxAttempts: number,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return checkMemoryRateLimit(`anon:${actionKey}`, windowSeconds * 1000, maxAttempts);
  }

  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_action_key: actionKey,
    p_window_seconds: windowSeconds,
    p_max_attempts: maxAttempts,
  });

  if (error) {
    return false;
  }
  return Boolean(data);
}
