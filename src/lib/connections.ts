// Connected apps: the small pure pieces.

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function syncedAgo(iso: string | null, now: number): string {
  if (!iso) return 'not yet';
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export type ConnectOutcome = { kind: 'connected' } | { kind: 'error'; message: string };

const WHY: Record<string, string> = {
  denied: 'Strava wasn’t connected. Nothing changed.',
  scope: 'Leave the activities box ticked on Strava, then try again.',
  failed: 'Strava didn’t accept those keys. Check both and try again.',
};

/** Reads what the Strava round trip left in the address, and the address without it. */
export function readConnectOutcome(search: string): { outcome: ConnectOutcome | null; search: string } {
  const params = new URLSearchParams(search);
  const error = params.get('connect_error');
  const outcome: ConnectOutcome | null = error
    ? { kind: 'error', message: WHY[error] ?? WHY.failed }
    : params.get('connected') === 'strava'
      ? { kind: 'connected' }
      : null;
  params.delete('connected');
  params.delete('connect_error');
  const rest = params.toString();
  return { outcome, search: rest ? `?${rest}` : '' };
}
