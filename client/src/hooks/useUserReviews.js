import { useCallback, useEffect, useState } from 'react';
import { getUserReviews } from '../services/userApi.js';

const EMPTY = {
  key: null,
  items: [],
  page: 0,
  totalPages: 0,
  totalResults: 0,
  failed: false,
  loadingMore: false,
  moreFailed: false,
};

function mergeById(current, incoming) {
  const seen = new Set(current.map((review) => review.id));
  return [...current, ...incoming.filter((review) => !seen.has(review.id))];
}

export function useUserReviews(username) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(EMPTY);
  const key = `${username}:${attempt}`;

  useEffect(() => {
    let active = true;

    getUserReviews(username, 1)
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
      .catch(() => {
        if (active) setState({ ...EMPTY, key, failed: true });
      });

    return () => {
      active = false;
    };
  }, [key, username]);

  const loadMore = useCallback(() => {
    if (state.key !== key || state.failed || state.loadingMore || state.page >= state.totalPages) return;

    setState((current) => ({ ...current, loadingMore: true, moreFailed: false }));

    getUserReviews(username, state.page + 1)
      .then((data) => {
        setState((current) =>
          current.key !== key
            ? current
            : {
                ...current,
                items: mergeById(current.items, data.results),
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

  const status = state.key !== key ? 'loading' : state.failed ? 'error' : 'ready';

  return {
    status,
    reviews: status === 'ready' ? state.items : [],
    totalResults: status === 'ready' ? state.totalResults : 0,
    hasMore: status === 'ready' && state.page < state.totalPages,
    loadingMore: state.loadingMore,
    moreFailed: state.moreFailed,
    loadMore,
    retry,
  };
}