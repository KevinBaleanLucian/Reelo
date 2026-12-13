import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatContext } from './ChatContext.js';
import { useAuth } from '../hooks/useAuth.js';
import { createSocket } from '../services/socket.js';
import { getUnreadCount } from '../services/chatApi.js';

export default function ChatProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const username = user?.username ?? null;

  const [unreadState, setUnreadState] = useState({ userId: null, count: 0 });
  const [openState, setOpenState] = useState({ userId: null, open: false, target: null, request: 0 });
  const [pulse, setPulse] = useState(0);

  const socketRef = useRef(null);
  const listenersRef = useRef(new Map());
  const requestRef = useRef(0);

  const unread = unreadState.userId === userId ? unreadState.count : 0;
  const isOpen = openState.userId === userId && openState.open;
  const target = isOpen ? openState.target : null;

  const dispatch = useCallback((event, data) => {
    const listeners = listenersRef.current.get(event);
    if (!listeners) return;
    for (const listener of [...listeners]) listener(data);
  }, []);

  const subscribe = useCallback((event, listener) => {
    const listeners = listenersRef.current;
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(listener);
    return () => listeners.get(event)?.delete(listener);
  }, []);

  const emit = useCallback((event, data) => {
    socketRef.current?.emit(event, data);
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!userId) return;
    const requestId = ++requestRef.current;
    try {
      const count = await getUnreadCount();
      if (requestId === requestRef.current) setUnreadState({ userId, count });
    } catch {

    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    let socket = null;
    let connectedBefore = false;

    const requestId = ++requestRef.current;
    getUnreadCount().then(
      (count) => {
        if (requestId === requestRef.current) setUnreadState({ userId, count });
      },
      () => {}
    );

    createSocket().then(
      (created) => {
        if (cancelled) {
          created.disconnect();
          return;
        }
        socket = created;
        socketRef.current = socket;

        socket.on('connect', () => {
          if (connectedBefore) {
            dispatch('chat:resync', null);
            refreshUnread();
          }
          connectedBefore = true;
        });
        socket.onAny((event, data) => dispatch(event, data));
      },
      () => {

      }
    );

    return () => {
      cancelled = true;
      socket?.disconnect();
      socketRef.current = null;
      requestRef.current += 1;
    };
  }, [userId, refreshUnread, dispatch]);

  useEffect(() => {
    if (!userId) return undefined;

    const offMessage = subscribe('chat:message', (message) => {
      refreshUnread();
      if (message.sender !== username) setPulse((value) => value + 1);
    });
    const offRead = subscribe('chat:read', refreshUnread);
    const offDeleted = subscribe('chat:deleted', refreshUnread);

    return () => {
      offMessage();
      offRead();
      offDeleted();
    };
  }, [userId, username, subscribe, refreshUnread]);

  const openChat = useCallback(
    (withUsername = null) => {
      setOpenState((state) => ({
        userId,
        open: true,
        target: withUsername,
        request: state.request + 1,
      }));
    },
    [userId]
  );

  const closeChat = useCallback(() => {
    setOpenState((state) => ({ ...state, open: false, target: null }));
  }, []);

  const toggleChat = useCallback(() => {
    if (isOpen) closeChat();
    else openChat();
  }, [isOpen, openChat, closeChat]);

  const value = useMemo(
    () => ({
      unread,
      pulse,
      isOpen,
      target,
      openRequest: openState.request,
      openChat,
      closeChat,
      toggleChat,
      subscribe,
      emit,
      refreshUnread,
    }),
    [unread, pulse, isOpen, target, openState.request, openChat, closeChat, toggleChat, subscribe, emit, refreshUnread]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}