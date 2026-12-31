// Guest-mode /year API: the in-memory mirror of YearController / YearService, with
// util/YearRules ported — change both together. Pure over module state;
// `resolveGuestYear` returns null for anything it doesn't own.

import { localToday } from '@/lib/finance-ledger';
import { addDays, weekOf } from '@/lib/year';
import type {
  KeepSize, PhraseCard, PhraseResult, PromisePayload, Race, RacePayload, YearKit, YearMoment, YearMomentPayload, YearPlan, YearPlanPayload, YearPromise, YearState,
} from '@/types/year';
import { dummyStravaActivities } from './dummy-data';

interface Response {
  status: number;
  body: unknown;
}

const ok = (data: unknown): Response => ({ status: 200, body: { data } });
const created = (data: unknown): Response => ({ status: 201, body: { data } });
const bad = (message: string): Response => ({ status: 400, body: { message } });

const INTERVALS = [1, 3, 7, 16, 35, 70];
let seq = 0;
const nextId = (kind: string) => `${kind}-guest-${++seq}`;
const clean = (text?: string | null) => (text?.trim() ? text.trim() : null);

export const planningYear = (today: string): number => Number(today.slice(0, 4)) + (today.slice(5) >= '12-15' ? 1 : 0);

/** Port of YearRules.review. */
export function reviewCard(card: PhraseCard | undefined, result: PhraseResult, today: string): PhraseCard {
  let box = card?.box ?? 0;
  let days = 1;
  if (result === 'GOT') {
    if (card?.last === today) return card;
    if (card) box = Math.min(box + 1, INTERVALS.length - 1);
    days = INTERVALS[box];
  } else if (result === 'AGAIN') box = 0;
  return { box, due: addDays(today, days), last: today };
}

const start = localToday();
const ago = (days: number) => addDays(start, -days);
const race = (over: Partial<Race> & Pick<Race, 'name' | 'date' | 'distanceKm'>): Race => ({
  id: nextId('race'), city: null, url: null, bib: null, status: 'PLANNED', finishSeconds: null, memory: null, ...over,
});
const hello = (days: number, step: string, expected: number, actual: number, over: Partial<YearMoment> = {}): YearMoment => ({
  id: nextId('moment'), kind: 'HELLO', pillar: 'people', date: ago(days), step, expected, actual,
  text: null, person: null, followUp: null, followedUp: false, ...over,
});

let plan: YearPlan | null = null;
const lastMonday = addDays(weekOf(start)[0], -7);
/** Last week's, so a guest lands on the weekly check-in. */
let promises: YearPromise[] = [{
  id: nextId('promise'), weekStart: lastMonday, madeOn: lastMonday, focus: 'strength', cue: 'I get home', action: 'do squats and push-ups for 20 minutes',
  small: 'do one set of each', days: [1, 3, 5], remindAt: null, kept: { [lastMonday]: 'FULL', [addDays(lastMonday, 4)]: 'SMALL' },
}];
let races: Race[] = [
  race({ name: 'Lakeside 5K', date: ago(75), distanceKm: 5, city: 'Lakeside', bib: '1187', status: 'FINISHED', finishSeconds: 1935, memory: 'Rained the whole way. Smiled the whole way.' }),
  race({ name: 'City Night 5K', date: ago(26), distanceKm: 5, city: 'Old Town', bib: '402', status: 'FINISHED', finishSeconds: 1842 }),
  race({ name: 'Winter 10K', date: addDays(start, 39), distanceKm: 10, city: 'University campus', bib: '2316' }),
  race({ name: 'Monsoon Half', date: addDays(start, 210), distanceKm: 21.1, city: 'Old Town' }),
];
let moments: YearMoment[] = [
  hello(12, 'thank-by-name', 2, 4),
  hello(8, 'ask-pick', 3, 3, { text: 'The barista grows coffee at home' }),
  hello(4, 'comment-shared', 2, 4, { person: 'Maya', text: 'Training for her first half', followUp: 'How did your long run go?' }),
  hello(1, 'colleague-weekend', 3, 5, { person: 'Arun', text: 'Went trekking', followUp: 'Which trek are you doing next?' }),
];
let kit: YearKit = {
  stories: { 'for-fun': 'I run, slowly but often. I’m collecting race bibs for my wall. What about you?' },
  cards: {
    'hola-que-tal': { box: 2, due: addDays(start, 4), last: ago(3) },
    'como-te-llamas': { box: 1, due: start, last: ago(3) },
    'mucho-gusto': { box: 0, due: start, last: ago(1) },
    'de-donde-eres': { box: 0, due: start, last: ago(1) },
  },
  custom: [],
  practised: [ago(4), ago(3), ago(1)],
};

function getState(today: string): YearState {
  const since = addDays(today, -34);
  const inWindow = (d: string) => d >= since && d <= today;
  return {
    year: planningYear(today),
    plan,
    races: [...races].sort((a, b) => a.date.localeCompare(b.date)),
    moments,
    kit,
    promises,
    signals: {
      health: dummyStravaActivities.map((a) => a.date).filter(inWindow),
      calm: [1, 2, 5, 9, 13].map(ago),
      food: [0, 1, 2, 4, 5, 6, 8, 9, 11, 12].map(ago),
      story: [2, 6, 8].map(ago),
    },
    runs: dummyStravaActivities
      .filter((a) => a.sportType === 'Run' && (a.distanceKm ?? 0) > 0)
      .map((a) => ({ date: a.date, km: a.distanceKm ?? 0, seconds: a.movingTimeMinutes ? Math.round(a.movingTimeMinutes * 60) : null })),
    program: null,
  };
}

function toRace(payload: RacePayload, id: string): Race | string {
  if (!clean(payload.name)) return 'Name is required';
  if (!payload.date) return 'Date is required';
  if (!(payload.distanceKm >= 0.5 && payload.distanceKm <= 250)) return 'Distance is required';
  if (clean(payload.url) && !/^https?:\/\/.+/.test(payload.url!)) return 'The link should start with https://';
  const status = payload.status ?? 'PLANNED';
  if (status === 'FINISHED' && payload.date > addDays(localToday(), 1)) return "That race hasn't happened yet";
  return {
    id, status, name: payload.name.trim(), date: payload.date, distanceKm: payload.distanceKm,
    city: clean(payload.city), url: clean(payload.url), bib: clean(payload.bib), memory: clean(payload.memory),
    finishSeconds: status === 'FINISHED' ? (payload.finishSeconds ?? null) : null,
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
      statements: Object.fromEntries(Object.entries(statements).filter(([, text]) => clean(text))),
      seasons: seasons.map((s) => ({ ...s, keep: s.keep.filter((k) => k !== s.lead) })).sort((a, b) => a.quarter - b.quarter),
    };
    return ok(plan);
  }

  const monday = weekOf(today)[0];
  const current = promises.find((p) => p.weekStart === monday);
  const putPromise = (saved: YearPromise) => {
    promises = [...promises.filter((p) => p.weekStart !== monday), saved];
    return ok(saved);
  };
  // The server also puts reminders on the calendar; the guest calendar is left alone.
  if (path === '/promise' && method === 'PUT') {
    const p = body<PromisePayload>();
    if (!clean(p.cue) || !clean(p.action) || !clean(p.small)) return bad('Say when, what, and a version for a hard day');
    if (!p.days?.length) return bad('Pick at least one day');
    return putPromise({
      id: current?.id ?? nextId('promise'), weekStart: monday, madeOn: current?.madeOn ?? today, kept: current?.kept ?? null, focus: p.focus,
      cue: p.cue.trim(), action: p.action.trim(), small: p.small.trim(), days: [...new Set(p.days)].sort(), remindAt: clean(p.remindAt),
    });
  }
  if (path === '/promise/keep' && method === 'POST') {
    if (!current) return bad("There's no promise for this week yet");
    const { [today]: _was, ...kept } = current.kept ?? {};
    void _was;
    const { size } = body<{ size: KeepSize | null }>();
    return putPromise({ ...current, kept: size ? { ...kept, [today]: size } : kept });
  }

  const raceId = path.match(/^\/races\/([^/]+)$/)?.[1];
  if (path === '/races' && method === 'POST') {
    const saved = toRace(body<RacePayload>(), nextId('race'));
    if (typeof saved === 'string') return bad(saved);
    races = [...races, saved];
    return created(saved);
  }
  if (raceId) {
    if (!races.some((r) => r.id === raceId)) return bad(`Race not found with id: ${raceId}`);
    if (method === 'DELETE') {
      races = races.filter((r) => r.id !== raceId);
      return ok(null);
    }
    const saved = toRace(body<RacePayload>(), raceId);
    if (typeof saved === 'string') return bad(saved);
    races = races.map((r) => (r.id === raceId ? saved : r));
    return ok(saved);
  }

  if (path === '/moments' && method === 'POST') {
    const m = body<YearMomentPayload>();
    if (m.kind === 'HELLO' && m.actual == null) return bad('Say how it went');
    if (m.kind === 'EVIDENCE' && !clean(m.text)) return bad('Write what you did');
    const isHello = m.kind === 'HELLO';
    const saved: YearMoment = {
      id: nextId('moment'), kind: m.kind, date: m.date, text: clean(m.text), followedUp: false,
      pillar: isHello ? 'people' : (m.pillar ?? 'health'),
      step: isHello ? (m.step ?? null) : null,
      person: isHello ? clean(m.person) : null,
      expected: isHello ? (m.expected ?? null) : null,
      actual: isHello ? (m.actual ?? null) : null,
      followUp: isHello ? clean(m.followUp) : null,
    };
    moments = [...moments, saved];
    return created(saved);
  }
  const momentId = path.match(/^\/moments\/([^/]+)/)?.[1];
  if (momentId) {
    const found = moments.find((m) => m.id === momentId);
    if (!found) return bad(`Moment not found with id: ${momentId}`);
    if (method === 'DELETE') {
      moments = moments.filter((m) => m.id !== momentId);
      return ok(null);
    }
    const saved = { ...found, followedUp: true };
    moments = moments.map((m) => (m.id === momentId ? saved : m));
    return ok(saved);
  }

  const storyKey = path.match(/^\/stories\/([a-z0-9-]+)$/)?.[1];
  if (storyKey) {
    const { [storyKey]: _old, ...rest } = kit.stories ?? {};
    void _old;
    const text = clean(body<{ text?: string }>().text);
    kit = { ...kit, stories: text ? { ...rest, [storyKey]: text } : rest };
    return ok(kit);
  }

  if (path === '/phrases' && method === 'POST') {
    const { es, en } = body<{ es: string; en: string }>();
    if (!clean(es) || !clean(en)) return bad('Write the Spanish and what it means');
    kit = { ...kit, custom: [...(kit.custom ?? []), { key: `own-${++seq}`, es: es.trim(), en: en.trim() }] };
    return created(kit);
  }
  const phrase = path.match(/^\/phrases\/([a-z0-9-]+)(\/review)?$/);
  if (phrase) {
    const [, key, review] = phrase;
    if (review) {
      const card = reviewCard(kit.cards?.[key], body<{ result: PhraseResult }>().result, today);
      kit = { ...kit, cards: { ...kit.cards, [key]: card }, practised: [...new Set([...(kit.practised ?? []), today])] };
    } else {
      const { [key]: _gone, ...cards } = kit.cards ?? {};
      void _gone;
      kit = { ...kit, cards, custom: (kit.custom ?? []).filter((x) => x.key !== key) };
    }
    return ok(kit);
  }
  return null;
}
