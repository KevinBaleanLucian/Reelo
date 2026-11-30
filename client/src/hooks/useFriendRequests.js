import { useContext, useSyncExternalStore } from 'react';
import { FriendRequestsContext } from '../context/FriendRequestsContext.js';

const EMPTY = { incoming: [], outgoing: [] };
const INITIAL = { requests: null, failed: false };

export function useFriendRequests() {
  const store = useContext(FriendRequestsContext);

  if (!store) {
    throw new Error('useFriendRequests must be used inside <FriendRequestsProvider>');
  }

  const state = useSyncExternalStore(store.subscribe, store.getState, () => INITIAL);

  return {
    requests: state.requests ?? EMPTY,
    loaded: state.requests !== null,
    failed: state.failed && state.requests === null,
    incomingCount: state.requests?.incoming.length ?? 0,
    refresh: store.refresh,
    removeIncoming: store.removeIncoming,
    removeOutgoing: store.removeOutgoing,
  };
}