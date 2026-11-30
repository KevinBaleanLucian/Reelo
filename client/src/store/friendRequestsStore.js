import { getFriendRequests } from '../services/friendApi.js';

const INITIAL = { requests: null, failed: false };

export function createFriendRequestsStore() {
  let enabled = false;
  let generation = 0;
  let state = INITIAL;
  let pending = null;
  const listeners = new Set();

  function setState(next) {
    state = next;
    for (const listener of listeners) listener();
  }

  function load() {
    if (!enabled) return Promise.resolve();
    if (pending) return pending;

    const current = generation;

    pending = getFriendRequests()
      .then((requests) => {
        if (current === generation) setState({ requests, failed: false });
      })
      .catch(() => {
        if (current === generation) setState({ ...state, failed: true });
      })
      .finally(() => {
        if (current === generation) pending = null;
      });

    return pending;
  }

  function removeFrom(list, username) {
    if (!state.requests) return;
    setState({
      ...state,
      requests: {
        ...state.requests,
        [list]: state.requests[list].filter((request) => request.username !== username),
      },
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getState() {
      return state;
    },

    refresh() {
      return load();
    },

    removeIncoming(username) {
      removeFrom('incoming', username);
    },

    removeOutgoing(username) {
      removeFrom('outgoing', username);
    },

    enable() {
      if (enabled) return;
      enabled = true;
      load();
    },

    reset() {
      generation += 1;
      enabled = false;
      pending = null;
      setState(INITIAL);
    },
  };
}