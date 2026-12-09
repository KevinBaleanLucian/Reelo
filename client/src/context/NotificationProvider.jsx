import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NotificationContext } from './NotificationContext.js';
import { useAuth } from '../hooks/useAuth.js';
import { useChat } from '../hooks/useChat.js';
import { useFriendRequests } from '../hooks/useFriendRequests.js';
import { getUnreadNotifications } from '../services/notificationApi.js';

export default function NotificationProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { subscribe } = useChat();
  const { refresh: refreshRequests } = useFriendRequests();

  const [countState, setCountState] = useState({ userId: null, count: 0, pulse: 0 });
  const [openState, setOpenState] = useState({ userId: null, open: false });
  const requestRef = useRef(0);

  const unread = countState.userId === userId ? countState.count : 0;
  const pulse = countState.userId === userId ? countState.pulse : 0;
  const isOpen = openState.userId === userId && openState.open;

  const applyCount = useCallback((forUser, count) => {
    setCountState((previous) => {
      const sameUser = previous.userId === forUser;
      const grew = sameUser && count > previous.count;
      return {
        userId: forUser,
        count,
        pulse: grew ? previous.pulse + 1 : sameUser ? previous.pulse : 0,
      };
    });
  }, []);

  const refreshCount = useCallback(() => {
    if (!userId) return;
    const requestId = ++requestRef.current;
    getUnreadNotifications().then(
      (count) => {
        if (requestId === requestRef.current) applyCount(userId, count);
      },
      () => {}
    );
  }, [userId, applyCount]);

  useEffect(() => {
    if (!userId) return undefined;

    const requestId = ++requestRef.current;
    getUnreadNotifications().then(
      (count) => {
        if (requestId === requestRef.current) applyCount(userId, count);
      },
      () => {}
    );

    return () => {
      requestRef.current += 1;
    };
  }, [userId, applyCount]);

  useEffect(() => {
    if (!userId) return undefined;

    const handleChange = () => {
      refreshCount();
      refreshRequests();
    };

    const unsubscribers = [
      subscribe('notification:changed', handleChange),
      subscribe('chat:resync', handleChange),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [userId, subscribe, refreshCount, refreshRequests]);

  const open = useCallback(() => setOpenState({ userId, open: true }), [userId]);
  const close = useCallback(() => setOpenState((state) => ({ ...state, open: false })), []);
  const toggle = useCallback(() => {
    if (isOpen) close();
    else open();
  }, [isOpen, open, close]);

  const clearCount = useCallback(() => applyCount(userId, 0), [userId, applyCount]);

  const value = useMemo(
    () => ({ unread, pulse, isOpen, open, close, toggle, refreshCount, clearCount }),
    [unread, pulse, isOpen, open, close, toggle, refreshCount, clearCount]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}