// Strictly-typed connections service — one-liners over instance.safeCall<T>().
import { instance } from './http/api-request';
import type { SafeResult } from '../types/api';
import type { Connection, ConnectionProvider, ConnectionSyncResult, StravaConnectPayload } from '../types/connections';
import * as E from './endpoints/connections-endpoints';

/** The first read brings years of activities in, a page at a time. */
const SYNC_TIMEOUT_MS = 90_000;

export const connectionsService = {
  list: (): Promise<SafeResult<Connection[]>> => instance.safeCall<Connection[]>(E.API_GET_CONNECTIONS),
  sync: (force: boolean): Promise<SafeResult<ConnectionSyncResult>> =>
    instance.safeCall<ConnectionSyncResult>(E.API_SYNC_CONNECTIONS, { query: { force }, timeoutMs: SYNC_TIMEOUT_MS }),
  /** Answers with Strava's approval page. */
  connectStrava: (payload: StravaConnectPayload): Promise<SafeResult<{ url: string }>> =>
    instance.safeCall<{ url: string }>(E.API_CONNECT_STRAVA, { body: payload }),
  connectDuolingo: (username: string): Promise<SafeResult<Connection[]>> =>
    instance.safeCall<Connection[]>(E.API_CONNECT_DUOLINGO, { body: { username } }),
  disconnect: (provider: ConnectionProvider): Promise<SafeResult<Connection[]>> =>
    instance.safeCall<Connection[]>(E.API_DISCONNECT, { params: { provider: provider.toLowerCase() } }),
};
