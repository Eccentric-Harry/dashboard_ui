// Guest-mode /connections API: a sample of both apps already connected. Guests can look and
// disconnect, but there is no account of theirs to connect.

import { isoDate } from '@/lib/insights/engine';
import type { Connection, ConnectionProvider } from '@/types/connections';

const NONE = { hasKeys: false, name: null, error: null, lastSyncedAt: null, duolingo: null };
const dayAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
};
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

let connections: Connection[] = [
  { provider: 'STRAVA', status: 'CONNECTED', hasKeys: true, name: 'Sample athlete', error: null, lastSyncedAt: minutesAgo(12), duolingo: null },
  {
    provider: 'DUOLINGO', status: 'CONNECTED', hasKeys: false, name: 'sample-learner', error: null, lastSyncedAt: minutesAgo(25),
    duolingo: { streak: 412, streakSince: dayAgo(420), totalXp: 21480, spanishXp: 20140, spanishXpThisWeek: 130, recentDays: { [dayAgo(2)]: 85, [dayAgo(1)]: 45 } },
  },
];

export function resolveGuestConnections(url: URL, method: string): { status: number; body: unknown } | null {
  const path = url.pathname.split('/api/v1/connections')[1];
  if (path === undefined || (path !== '' && !path.startsWith('/'))) return null;
  if (path === '' && method === 'GET') return { status: 200, body: { data: connections } };
  if (path === '/sync' && method === 'POST') {
    if (url.searchParams.get('force') === 'true') connections = connections.map((c) => (c.status === 'CONNECTED' ? { ...c, lastSyncedAt: minutesAgo(0) } : c));
    return { status: 200, body: { data: { changed: false, connections } } };
  }
  if (method === 'DELETE') {
    const provider = path.slice(1).toUpperCase() as ConnectionProvider;
    connections = connections.map((c) => (c.provider === provider ? { ...NONE, provider, status: 'NOT_CONNECTED' } : c));
    return { status: 200, body: { data: connections } };
  }
  if (method === 'POST') return { status: 400, body: { message: 'Sign in to connect your own account' } };
  return null;
}
