// /year store: the route's one read. Components call yearService, then hand the server's
// answer to an apply* action.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { createSelectors, remoteStateWith, requestAndSet, type RemoteDataStatus } from './zustand-utils';
import { yearService } from '../services/year-service';
import type { Race, YearKit, YearMoment, YearPlan, YearPromise, YearState } from '../types/year';

interface YearStoreState {
  state: RemoteDataStatus<YearState | null>;
}

interface YearStoreActions {
  actions: {
    load: () => Promise<void>;
    applyPlan: (plan: YearPlan) => void;
    applyPromise: (promise: YearPromise) => void;
    applyRace: (race: Race) => void;
    removeRace: (id: string) => void;
    applyMoment: (moment: YearMoment) => void;
    removeMoment: (id: string) => void;
    applyKit: (kit: YearKit) => void;
  };
}

type YearStore = YearStoreState & YearStoreActions;

const upsert = <T extends { id: string }>(list: T[], item: T) => {
  const index = list.findIndex((x) => x.id === item.id);
  if (index >= 0) list[index] = item;
  else list.push(item);
};

const useYearStoreBase = create<YearStore>()(
  devtools(
    immer((set) => {
      const edit = (change: (state: YearState) => void) =>
        set((s) => {
          if (s.state.data) change(s.state.data);
        });
      return {
        state: remoteStateWith<YearState | null>(null),
        actions: {
          load: async () => {
            await requestAndSet<YearStore, 'state'>('state', yearService.getYear, set);
          },
          applyPlan: (plan) => edit((s) => void (s.plan = plan)),
          applyPromise: (promise) => edit((s) => upsert(s.promises, promise)),
          applyRace: (race) => edit((s) => upsert(s.races, race)),
          removeRace: (id) => edit((s) => void (s.races = s.races.filter((r) => r.id !== id))),
          applyMoment: (moment) => edit((s) => upsert(s.moments, moment)),
          removeMoment: (id) => edit((s) => void (s.moments = s.moments.filter((m) => m.id !== id))),
          applyKit: (kit) => edit((s) => void (s.kit = kit)),
        },
      };
    }),
    { name: 'YearStore' },
  ),
);

export const useYearStore = createSelectors(useYearStoreBase);

/** Stable module-level handle. */
export const yearActions = useYearStoreBase.getState().actions;
