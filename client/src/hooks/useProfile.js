import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth.js';
import { getProfile } from '../services/userApi.js';

export function useProfile(username) {
  const { status: authStatus, user } = useAuth();
  const viewer = authStatus === 'loading' ? null : authStatus === 'authenticated' ? String(user.id) : 'anon';

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, profile: null, error: null });

  const key = viewer === null ? null : `${username}:${viewer}:${attempt}`;

  useEffect(() => {
    if (key === null) return undefined;
    let active = true;

    getProfile(username)
      .then((profile) => {
        if (active) setResult({ key, profile, error: null });
      })
      .catch((error) => {
        if (!active) return;
        const status = error.response?.status;
        setResult({ key, profile: null, error: status === 404 || status === 400 ? 'not-found' : 'failed' });
      });

    return () => {
      active = false;
    };
  }, [key, username]);

  let status = 'loading';
  if (key !== null && result.key === key) {
    status = result.error === 'not-found' ? 'not-found' : result.error ? 'error' : 'ready';
  }

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { profile: status === 'ready' ? result.profile : null, status, reload };
}