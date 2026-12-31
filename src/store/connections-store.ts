// Connected apps (Strava, Duolingo). `sync` answers whether anything new arrived; the page that
// asked then reloads its own data.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { createSelectors, emptyRemoteStateWithArray, requestAndSet, type RemoteDataStatus } from './zustand-utils';
import { connectionsService } from '../services/connections-service';
import type { Connection } from '../types/connections';

interface ConnectionsState {
  connections: RemoteDataStatus<Connection[]>;
  syncing: boolean;
}

interface ConnectionsActions {
  actions: {
    load: () => Promise<void>;
    apply: (connections: Connection[]) => void;
    sync: (force?: boolean) => Promise<boolean>;
  };
}

type ConnectionsStore = ConnectionsState & ConnectionsActions;

const useConnectionsStoreBase = create<ConnectionsStore>()(
  devtools(
    immer((set, get) => ({
      connections: emptyRemoteStateWithArray<Connection>(),
      syncing: false,
      actions: {
        load: async () => {
          await requestAndSet<ConnectionsStore, 'connections'>('connections', connectionsService.list, set);
        },
        apply: (connections) =>
          set((s) => {
            s.connections.data = connections;
          }),
        sync: async (force = false) => {
          set((s) => void (s.syncing = true));
          const res = await connectionsService.sync(force);
          set((s) => void (s.syncing = false));
          if (!res.data) return false;
          get().actions.apply(res.data.connections);
          return res.data.changed;
        },
      },
    })),
    { name: 'ConnectionsStore' },
  ),
);

export const useConnectionsStore = createSelectors(useConnectionsStoreBase);

/** Stable module-level handle. */
export const connectionsActions = useConnectionsStoreBase.getState().actions;
