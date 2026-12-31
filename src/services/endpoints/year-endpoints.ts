// Declarative /year endpoint descriptors (YearController).
import type { ApiEndpoint } from '../api-config';

type Id = { id: string };
type Key = { key: string };

export const API_GET_YEAR: ApiEndpoint = { url: '/year', method: 'get' };
export const API_SAVE_YEAR_PLAN: ApiEndpoint = { url: '/year/plan', method: 'put' };
export const API_SAVE_PROMISE: ApiEndpoint = { url: '/year/promise', method: 'put' };
export const API_KEEP_PROMISE: ApiEndpoint = { url: '/year/promise/keep', method: 'post' };
export const API_CREATE_RACE: ApiEndpoint = { url: '/year/races', method: 'post' };
export const API_UPDATE_RACE: ApiEndpoint<Id> = { url: ({ id }) => `/year/races/${id}`, method: 'put' };
export const API_DELETE_RACE: ApiEndpoint<Id> = { url: ({ id }) => `/year/races/${id}`, method: 'delete' };
export const API_ADD_YEAR_MOMENT: ApiEndpoint = { url: '/year/moments', method: 'post' };
export const API_FOLLOWED_UP: ApiEndpoint<Id> = { url: ({ id }) => `/year/moments/${id}/followed-up`, method: 'post' };
export const API_DELETE_YEAR_MOMENT: ApiEndpoint<Id> = { url: ({ id }) => `/year/moments/${id}`, method: 'delete' };
export const API_SAVE_STORY: ApiEndpoint<Key> = { url: ({ key }) => `/year/stories/${key}`, method: 'put' };
export const API_ADD_PHRASE: ApiEndpoint = { url: '/year/phrases', method: 'post' };
export const API_REVIEW_PHRASE: ApiEndpoint<Key> = { url: ({ key }) => `/year/phrases/${key}/review`, method: 'post' };
export const API_DELETE_PHRASE: ApiEndpoint<Key> = { url: ({ key }) => `/year/phrases/${key}`, method: 'delete' };
