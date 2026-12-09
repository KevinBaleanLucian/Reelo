import { useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from './useChat.js';
import { useNotifications } from './useNotifications.js';
import { getNotifications, markNotificationsRead } from '../services/notificationApi.js';

export const notificationKey = (note) => `${note.type}:${note.id}`;

export function useNotificationList() {
  const { subscribe } = useChat();
  const { clearCount } = useNotifications();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ attempt: -1, items: [], fresh: new Set(), error: null });
  const [hidden, setHidden] = useState(() => new Set());
  const latestRef = useRef(0);

  const receive = useCallback(
    (forAttempt, items) => {
      setResult((previous) => {
        const fresh = new Set(previous.fresh);
        items.forEach((item) => {
          if (item.unread) fresh.add(notificationKey(item));
        });
        return { attempt: forAttempt, items, fresh, error: null };
      });

      if (items.some((item) => item.unread)) {
        clearCount();
        markNotificationsRead().catch(() => {});
      }
    },
    [clearCount]
  );

  useEffect(() => {
    const requestId = ++latestRef.current;
    getNotifications().then(
      (items) => {
        if (requestId === latestRef.current) receive(attempt, items);
      },
      (error) => {
        if (requestId === latestRef.current) setResult((previous) => ({ ...previous, attempt, error }));
      }
    );
    return () => {
      latestRef.current += 1;
    };
  }, [attempt, receive]);

  const reload = useCallback(() => {
    const requestId = ++latestRef.current;
    getNotifications().then(
      (items) => {
        if (requestId === latestRef.current) receive(attempt, items);
      },
      () => {}
    );
  }, [attempt, receive]);

  useEffect(() => {
    const unsubscribers = [subscribe('notification:changed', reload), subscribe('chat:resync', reload)];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [subscribe, reload]);

  const status =
    result.attempt !== attempt
      ? 'loading'
      : result.error && result.items.length === 0
        ? 'error'
        : 'ready';

  const items = result.items.filter((item) => !hidden.has(notificationKey(item)));
  const isFresh = useCallback((item) => result.fresh.has(notificationKey(item)), [result.fresh]);
  const hide = useCallback((item) => setHidden((current) => new Set(current).add(notificationKey(item))), []);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { items, status, retry, hide, isFresh };
}