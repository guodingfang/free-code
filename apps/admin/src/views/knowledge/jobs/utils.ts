export function formatDuration(latencyMs?: number | null): string {
  if (latencyMs == null) return '—';
  return latencyMs >= 1000 ? `${(latencyMs / 1000).toFixed(2)} s` : `${latencyMs} ms`;
}
