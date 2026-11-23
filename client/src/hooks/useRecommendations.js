import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth.js';
import { getRecommendations } from '../services/recommendationApi.js';

const NO_ROWS = [];

export function useRecommendations() {
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'authenticated' ? user.id : null;

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, failed: false });

  const key = userId == null ? null : `${userId}:${attempt}`;

  useEffect(() => {
    if (key === null) return undefined;
    let active = true;

    getRecommendations()
      .then((data) => {
        if (active) setResult({ key, data, failed: false });
      })
      .catch(() => {
        if (active) setResult({ key, data: null, failed: true });
      });

    return () => {
      active = false;
    };
  }, [key]);

  let status = 'idle';
  if (key !== null) {
    status = result.key !== key ? 'loading' : result.failed ? 'error' : 'ready';
  }

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    status,
    rows: status === 'ready' ? result.data.rows : NO_ROWS,
    signals: status === 'ready' ? result.data.signals : null,
    retry,
  };
}