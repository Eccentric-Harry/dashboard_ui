// /year domain types — single source of truth. Mirrors YearController (/api/v1/year) and the
// year_plans, races, year_moments and year_kits collections. Counting lives in lib/year.ts.

export type PillarKey = 'health' | 'calm' | 'food' | 'people' | 'story';
export type FocusKey = 'run' | 'strength' | 'food' | 'calm' | 'hello' | 'english' | 'spanish';
export type RaceStatus = 'PLANNED' | 'FINISHED' | 'SKIPPED';
export type PhraseResult = 'GOT' | 'NEARLY' | 'AGAIN';

export interface Season {
  /** 1–4 */
  quarter: number;
  lead: FocusKey;
  /** At most two others, kept warm. */
  keep: FocusKey[];
}

export interface YearPlanPayload {
  statements: Partial<Record<PillarKey, string>>;
  seasons: Season[];
}

export interface YearPlan extends YearPlanPayload {
  id: string;
  year: number;
}

export interface Race {
  id: string;
  name: string;
  /** 'YYYY-MM-DD' */
  date: string;
  distanceKm: number;
  city: string | null;
  url: string | null;
  bib: string | null;
  status: RaceStatus;
  finishSeconds: number | null;
  memory: string | null;
}

export type RacePayload = Omit<Race, 'id'>;

export interface YearMoment {
  id: string;
  /** HELLO: a conversation started. EVIDENCE: one line of proof for a pillar. */
  kind: 'HELLO' | 'EVIDENCE';
  pillar: PillarKey;
  date: string;
  text: string | null;
  step: string | null;
  person: string | null;
  /** 1–5, guessed before. */
  expected: number | null;
  /** 1–5, how it went. */
  actual: number | null;
  followUp: string | null;
  followedUp: boolean;
}

export type YearMomentPayload = Pick<YearMoment, 'kind' | 'date'> &
  Partial<Pick<YearMoment, 'pillar' | 'text' | 'step' | 'person' | 'expected' | 'actual' | 'followUp'>>;

export interface PhraseCard {
  /** 0–5: how far apart its reviews have grown. */
  box: number;
  due: string;
  last: string;
}

export interface Phrase {
  key: string;
  es: string;
  en: string;
}

export interface YearKit {
  stories: Record<string, string> | null;
  cards: Record<string, PhraseCard> | null;
  custom: Phrase[] | null;
  /** Days with a phrase said out loud. */
  practised: string[] | null;
}

export interface YearRun {
  date: string;
  km: number;
}

export interface YearState {
  year: number;
  plan: YearPlan | null;
  races: Race[];
  moments: YearMoment[];
  kit: YearKit;
  /** Days another part of Life OS recorded something. A day absent is unknown, not missed. */
  signals: Partial<Record<PillarKey, string[]>>;
  runs: YearRun[];
  program: { title: string | null; endDate: string } | null;
}
