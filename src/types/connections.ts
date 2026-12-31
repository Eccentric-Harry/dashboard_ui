// Connected-app types — single source of truth. Mirrors ConnectionController (/api/v1/connections).

export type ConnectionProvider = 'STRAVA' | 'DUOLINGO';
export type ConnectionStatus = 'NOT_CONNECTED' | 'CONNECTED' | 'NEEDS_RECONNECT';

export interface DuolingoStats {
  streak: number;
  /** yyyy-MM-dd the running streak began. */
  streakSince: string | null;
  totalXp: number;
  /** Null when the profile has no Spanish course. */
  spanishXp: number | null;
  spanishXpThisWeek: number;
  /** Two weeks of Spanish XP by day, only days a gain was seen; an absent day is unknown. */
  recentDays: Record<string, number>;
}

export interface Connection {
  provider: ConnectionProvider;
  status: ConnectionStatus;
  /** Strava keys are stored, so approving again needs no typing. */
  hasKeys: boolean;
  name: string | null;
  /** Why the last sync didn't work, already in plain words. */
  error: string | null;
  lastSyncedAt: string | null;
  duolingo: DuolingoStats | null;
}

/** Both keys, or neither to reuse the saved ones. */
export interface StravaConnectPayload {
  clientId?: string;
  clientSecret?: string;
  origin: string;
  returnTo: string;
}

export interface ConnectionSyncResult {
  /** True when anything new arrived, so pages know to read again. */
  changed: boolean;
  connections: Connection[];
}
