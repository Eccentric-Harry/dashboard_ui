// Strictly-typed /year service — one-liners over instance.safeCall<T>().
import { instance } from './http/api-request';
import { localToday } from '@/lib/finance-ledger';
import type { SafeResult } from '../types/api';
import type {
  KeepSize, PhraseResult, PromisePayload, Race, RacePayload, YearKit, YearMoment, YearMomentPayload, YearPlan, YearPlanPayload, YearPromise, YearState,
} from '../types/year';
import * as E from './endpoints/year-endpoints';

/** The client's local day; the server falls back to its own when it is more than a day off. */
const today = () => ({ today: localToday() });

export const yearService = {
  getYear: (): Promise<SafeResult<YearState>> => instance.safeCall<YearState>(E.API_GET_YEAR, { query: today() }),
  savePlan: (payload: YearPlanPayload): Promise<SafeResult<YearPlan>> =>
    instance.safeCall<YearPlan>(E.API_SAVE_YEAR_PLAN, { query: today(), body: payload }),
  savePromise: (payload: PromisePayload): Promise<SafeResult<YearPromise>> =>
    instance.safeCall<YearPromise>(E.API_SAVE_PROMISE, { query: today(), body: payload }),
  /** Kept today; null takes it back. */
  keepPromise: (size: KeepSize | null): Promise<SafeResult<YearPromise>> =>
    instance.safeCall<YearPromise>(E.API_KEEP_PROMISE, { query: today(), body: { size } }),
  createRace: (payload: RacePayload): Promise<SafeResult<Race>> => instance.safeCall<Race>(E.API_CREATE_RACE, { body: payload }),
  updateRace: (id: string, payload: RacePayload): Promise<SafeResult<Race>> =>
    instance.safeCall<Race>(E.API_UPDATE_RACE, { params: { id }, body: payload }),
  deleteRace: (id: string): Promise<SafeResult<unknown>> => instance.safeCall(E.API_DELETE_RACE, { params: { id } }),
  addMoment: (payload: YearMomentPayload): Promise<SafeResult<YearMoment>> =>
    instance.safeCall<YearMoment>(E.API_ADD_YEAR_MOMENT, { body: payload }),
  markFollowedUp: (id: string): Promise<SafeResult<YearMoment>> =>
    instance.safeCall<YearMoment>(E.API_FOLLOWED_UP, { params: { id } }),
  deleteMoment: (id: string): Promise<SafeResult<unknown>> => instance.safeCall(E.API_DELETE_YEAR_MOMENT, { params: { id } }),
  /** An empty answer clears it. */
  saveStory: (key: string, text: string): Promise<SafeResult<YearKit>> =>
    instance.safeCall<YearKit>(E.API_SAVE_STORY, { params: { key }, body: { text } }),
  addPhrase: (es: string, en: string): Promise<SafeResult<YearKit>> =>
    instance.safeCall<YearKit>(E.API_ADD_PHRASE, { body: { es, en } }),
  reviewPhrase: (key: string, result: PhraseResult): Promise<SafeResult<YearKit>> =>
    instance.safeCall<YearKit>(E.API_REVIEW_PHRASE, { params: { key }, query: today(), body: { result } }),
  deletePhrase: (key: string): Promise<SafeResult<YearKit>> => instance.safeCall<YearKit>(E.API_DELETE_PHRASE, { params: { key } }),
};
