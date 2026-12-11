import { useCallback, useEffect, useRef, useState } from 'react';
import { searchUsers } from '../services/userApi.js';

const EMPTY = {
  key: null,
  results: [],
  page: 0,
  totalPages: 0,
  totalResults: 0,
  failed: false,
  moreStatus: 'idle',
};

export function usePeopleSearch(term) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(EMPTY);
  const aliveRef = useRef(true);
  const key = `${term}:${attempt}`;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    searchUsers(term, 1, { signal: controller.signal }).then(
      (data) => {
        setState({
          ...EMPTY,
          key,
          results: data.results,
          page: 1,
          totalPages: data.totalPages,
          totalResults: data.totalResults,
        });
      },
      () => {
        if (!controller.signal.aborted) setState({ ...EMPTY, key, failed: true });
      }
    );
    return () => controller.abort();
  }, [term, key]);

  const loadMore = useCallback(() => {
    if (state.key !== key || state.moreStatus === 'loading' || state.page >= state.totalPages) return;

    const nextPage = state.page + 1;
    setState((current) => ({ ...current, moreStatus: 'loading' }));

    searchUsers(term, nextPage).then(
      (data) => {
        if (!aliveRef.current) return;
        setState((current) => {
          if (current.key !== key) return current;
          const known = new Set(current.results.map((person) => person.username));
          return {
            ...current,
            results: [...current.results, ...data.results.filter((person) => !known.has(person.username))],
            page: nextPage,
            totalPages: data.totalPages,
            totalResults: data.totalResults,
            moreStatus: 'idle',
          };
        });
      },
      () => {
        if (aliveRef.current) {
          setState((current) => (current.key === key ? { ...current, moreStatus: 'error' } : current));
        }
      }
    );
  }, [state.key, state.moreStatus, state.page, state.totalPages, key, term]);

  const updatePerson = useCallback((username, friendship) => {
    setState((current) => ({
      ...current,
      results: current.results.map((person) => (person.username === username ? { ...person, friendship } : person)),
    }));
  }, []);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const status = state.key !== key ? 'loading' : state.failed ? 'error' : 'ready';

  return {
    status,
    results: status === 'ready' ? state.results : [],
    totalResults: state.totalResults,
    hasMore: status === 'ready' && state.page < state.totalPages,
    moreStatus: state.moreStatus,
    loadMore,
    retry,
    updatePerson,
  };
}