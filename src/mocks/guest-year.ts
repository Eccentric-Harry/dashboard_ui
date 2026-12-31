// Guest-mode /year API: the in-memory mirror of what the page uses of YearController.
// Pure over module state; `resolveGuestYear` returns null for anything it doesn't own.

import { localToday } from '@/lib/finance-ledger';
import { addDays } from '@/lib/year';
import type { EvidencePayload, PillarKey, YearMoment, YearPlan, YearPlanPayload, YearState } from '@/types/year';
import { dummyStravaActivities } from './dummy-data';

interface Response {
  status: number;
  body: unknown;
}

const ok = (data: unknown): Response => ({ status: 200, body: { data } });
const created = (data: unknown): Response => ({ status: 201, body: { data } });
const bad = (message: string): Response => ({ status: 400, body: { message } });

export const planningYear = (today: string): number => Number(today.slice(0, 4)) + (today.slice(5) >= '12-15' ? 1 : 0);

let seq = 0;
const start = localToday();
const ago = (days: number) => addDays(start, -days);
const evidence = (date: string, pillar: PillarKey, text: string): YearMoment => ({
  id: `moment-guest-${++seq}`, kind: 'EVIDENCE', pillar, date, text, person: null,
});

let plan: YearPlan | null = null;
let moments: YearMoment[] = [
  evidence(ago(8), 'people', 'Asked the barista what they’d pick'),
  evidence(ago(4), 'people', 'Called home and actually listened'),
  evidence(ago(1), 'people', 'Asked a colleague about their trek'),
];

function getState(today: string): YearState {
  const since = addDays(today, -34);
  return {
    year: planningYear(today),
    plan,
    moments,
    signals: {
      health: dummyStravaActivities.map((a) => a.date).filter((d) => d >= since && d <= today),
      calm: [1, 2, 5, 9, 13].map(ago),
      food: [0, 1, 2, 4, 5, 6, 8, 9, 11, 12].map(ago),
      story: [2, 6, 8].map(ago),
    },
    races: [],
    promises: [],
    kit: { practised: null },
  };
}

export function resolveGuestYear(url: URL, method: string, rawBody?: string): Response | null {
  const path = url.pathname.split('/api/v1/year')[1];
  if (path === undefined || (path !== '' && !path.startsWith('/'))) return null;
  const today = url.searchParams.get('today') ?? localToday();
  const body = <T>() => JSON.parse(rawBody || '{}') as T;

  if (path === '' && method === 'GET') return ok(getState(today));

  if (path === '/plan' && method === 'PUT') {
    const { statements, seasons } = body<YearPlanPayload>();
    plan = {
      id: 'plan-guest',
      year: planningYear(today),
      statements: Object.fromEntries(Object.entries(statements).filter(([, text]) => text.trim())),
      seasons,
    };
    return ok(plan);
  }

  if (path === '/moments' && method === 'POST') {
    const { text, date, pillar } = body<EvidencePayload>();
    if (!text?.trim()) return bad('Write what you did');
    const saved = evidence(date, pillar, text.trim());
    moments = [...moments, saved];
    return created(saved);
  }
  const momentId = path.match(/^\/moments\/([^/]+)$/)?.[1];
  if (momentId && method === 'DELETE') {
    if (!moments.some((m) => m.id === momentId)) return bad(`Moment not found with id: ${momentId}`);
    moments = moments.filter((m) => m.id !== momentId);
    return ok(null);
  }
  return null;
}
