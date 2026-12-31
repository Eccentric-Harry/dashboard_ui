// Declarative /connections endpoint descriptors (ConnectionController).
import type { ApiEndpoint } from '../api-config';

export const API_GET_CONNECTIONS: ApiEndpoint = { url: '/connections', method: 'get' };
export const API_SYNC_CONNECTIONS: ApiEndpoint = { url: '/connections/sync', method: 'post' };
export const API_CONNECT_STRAVA: ApiEndpoint = { url: '/connections/strava', method: 'post' };
export const API_CONNECT_DUOLINGO: ApiEndpoint = { url: '/connections/duolingo', method: 'post' };
export const API_DISCONNECT: ApiEndpoint<{ provider: string }> = { url: ({ provider }) => `/connections/${provider}`, method: 'delete' };
