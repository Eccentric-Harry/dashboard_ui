// /year store: the route's one read. Components call yearService, then hand the server's
// answer to an apply* action.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { createSelectors, remoteStateWith, requestAndSet, type RemoteDataStatus } from './zustand-utils';
import { yearService } from '../services/year-service';
import type { YearMoment, YearPlan, YearState } from '../types/year';

interface YearStoreState {
  state: RemoteDataStatus<YearState | null>;
}

interface YearStoreActions {
  actions: {
    load: () => Promise<void>;
    applyPlan: (plan: YearPlan) => void;
    applyMoment: (moment: YearMoment) => void;
    removeMoment: (id: string) => void;
  };
}

type YearStore = YearStoreState & YearStoreActions;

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
          applyMoment: (moment) => edit((s) => s.moments.push(moment)),
          removeMoment: (id) => edit((s) => void (s.moments = s.moments.filter((m) => m.id !== id))),
        },
      };
    }),
    { name: 'YearStore' },
  ),
);

export const useYearStore = createSelectors(useYearStoreBase);

/** Stable module-level handle. */
export const yearActions = useYearStoreBase.getState().actions;
