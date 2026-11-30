import { useCallback, useEffect, useState } from 'react';
import { getFriends } from '../services/friendApi.js';

const EMPTY = {
  key: null,
  items: [],
  page: 0,
  totalPages: 0,
  totalResults: 0,
  error: null,
  loadingMore: false,
  moreFailed: false,
};

function mergeByUsername(current, incoming) {
  const seen = new Set(current.map((friend) => friend.username));
  return [...current, ...incoming.filter((friend) => !seen.has(friend.username))];
}

export function useFriends(username) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(EMPTY);
  const key = `${username}:${attempt}`;

  useEffect(() => {
    let active = true;

    getFriends(username, 1)
      .then((data) => {
        if (!active) return;
        setState({
          ...EMPTY,
          key,
          items: data.results,
          page: data.page,
          totalPages: data.totalPages,
          totalResults: data.totalResults,
        });
      })
      .catch((error) => {
        if (!active) return;
        const status = error.response?.status;
        setState({ ...EMPTY, key, error: status === 404 || status === 400 ? 'not-found' : 'failed' });
      });

    return () => {
      active = false;
    };
  }, [key, username]);

  const loadMore = useCallback(() => {
    if (state.key !== key || state.error || state.loadingMore || state.page >= state.totalPages) return;

    setState((current) => ({ ...current, loadingMore: true, moreFailed: false }));

    getFriends(username, state.page + 1)
      .then((data) => {
        setState((current) =>
          current.key !== key
            ? current
            : {
                ...current,
                items: mergeByUsername(current.items, data.results),
                page: data.page,
                totalPages: data.totalPages,
                totalResults: data.totalResults,
                loadingMore: false,
              }
        );
      })
      .catch(() => {
        setState((current) => (current.key !== key ? current : { ...current, loadingMore: false, moreFailed: true }));
      });
  }, [state, key, username]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  let status = 'loading';
  if (state.key === key) {
    status = state.error === 'not-found' ? 'not-found' : state.error ? 'error' : 'ready';
  }

  return {
    status,
    friends: status === 'ready' ? state.items : [],
    totalResults: status === 'ready' ? state.totalResults : 0,
    hasMore: status === 'ready' && state.page < state.totalPages,
    loadingMore: state.loadingMore,
    moreFailed: state.moreFailed,
    loadMore,
    retry,
  };
}