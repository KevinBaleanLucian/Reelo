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

  const update = useCallback(
    (patch) => {
      setResult((current) => {
        if (current.key !== key || !current.profile) return current;
        const changes = typeof patch === 'function' ? patch(current.profile) : patch;
        return { ...current, profile: { ...current.profile, ...changes } };
      });
    },
    [key]
  );

  const refreshSilently = useCallback(() => {
    getProfile(username)
      .then((profile) => {
        setResult((current) => (current.key === key ? { ...current, profile } : current));
      })
      .catch(() => {});
  }, [key, username]);

  return { profile: status === 'ready' ? result.profile : null, status, reload,update,refreshSilently };
}