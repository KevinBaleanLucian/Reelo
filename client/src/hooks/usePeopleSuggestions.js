import { useEffect, useState } from 'react';
import { useAuth } from './useAuth.js';
import { useDebouncedValue } from './useDebouncedValue.js';
import { searchUsers } from '../services/userApi.js';

const MIN_LENGTH = 2;
const MAX_SUGGESTIONS = 3;

export function usePeopleSuggestions(query) {
  const { status: authStatus } = useAuth();
  const term = useDebouncedValue(query.trim(), 250);
  const enabled = authStatus === 'authenticated' && term.length >= MIN_LENGTH;
  const [result, setResult] = useState({ term: null, people: [], total: 0, failed: false });

  useEffect(() => {
    if (!enabled) return undefined;

    const controller = new AbortController();
    searchUsers(term, 1, { signal: controller.signal }).then(
      (data) => {
        setResult({
          term,
          people: data.results.slice(0, MAX_SUGGESTIONS),
          total: data.totalResults,
          failed: false,
        });
      },
      () => {
        if (!controller.signal.aborted) setResult({ term, people: [], total: 0, failed: true });
      }
    );

    return () => controller.abort();
  }, [enabled, term]);

  if (!enabled) return { status: 'idle', term, people: [], total: 0 };
  if (result.term !== term) return { status: 'loading', term, people: [], total: 0 };
  return { status: result.failed ? 'error' : 'ready', term, people: result.people, total: result.total };
}