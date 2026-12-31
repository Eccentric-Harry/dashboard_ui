// /year domain types — single source of truth. Mirrors what the page uses of YearController
// (/api/v1/year). The server still stores races, promises, hellos and phrases; the page only
// reads the days they left behind. Counting lives in lib/year.ts.

export type PillarKey = 'health' | 'calm' | 'food' | 'people' | 'story';
export type FocusKey = 'run' | 'strength' | 'food' | 'calm' | 'hello' | 'english' | 'spanish';

export interface Season {
  /** 1–4 */
  quarter: number;
  lead: FocusKey;
  keep: FocusKey[];
}

export interface YearPlanPayload {
  statements: Partial<Record<PillarKey, string>>;
  /** No longer shown; sent back as it came, because saving replaces the whole plan. */
  seasons: Season[];
}

export interface YearPlan extends YearPlanPayload {
  id: string;
  year: number;
}

export interface YearMoment {
  id: string;
  /** EVIDENCE: one line of proof for a pillar. HELLO: a conversation logged when the page had a hello log. */
  kind: 'HELLO' | 'EVIDENCE';
  pillar: PillarKey;
  date: string;
  text: string | null;
  person: string | null;
}

export type EvidencePayload = { kind: 'EVIDENCE' } & Pick<YearMoment, 'pillar' | 'date'> & { text: string };

export interface YearState {
  year: number;
  plan: YearPlan | null;
  moments: YearMoment[];
  /** Days another part of Life OS recorded something. A day absent is unknown, not missed. */
  signals: Partial<Record<PillarKey, string[]>>;
  // Read only for the days they count for.
  races: { name: string; date: string; status: 'PLANNED' | 'FINISHED' | 'SKIPPED' }[];
  promises: { focus: FocusKey; action: string; small: string; kept: Record<string, 'FULL' | 'SMALL'> | null }[];
  kit: { practised: string[] | null };
}
