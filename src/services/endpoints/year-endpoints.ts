// Declarative /year endpoint descriptors (YearController).
import type { ApiEndpoint } from '../api-config';

export const API_GET_YEAR: ApiEndpoint = { url: '/year', method: 'get' };
export const API_SAVE_YEAR_PLAN: ApiEndpoint = { url: '/year/plan', method: 'put' };
export const API_ADD_YEAR_MOMENT: ApiEndpoint = { url: '/year/moments', method: 'post' };
export const API_DELETE_YEAR_MOMENT: ApiEndpoint<{ id: string }> = { url: ({ id }) => `/year/moments/${id}`, method: 'delete' };
