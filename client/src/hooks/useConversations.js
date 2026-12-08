import { useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from './useChat.js';
import { getConversations } from '../services/chatApi.js';

const LIVE_EVENTS = ['chat:message', 'chat:read', 'chat:deleted', 'chat:resync'];

export function useConversations() {
  const { subscribe } = useChat();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ attempt: -1, conversations: [], error: null });
  const latestRef = useRef(0);

  const load = useCallback((forAttempt) => {
    const requestId = ++latestRef.current;
    getConversations().then(
      (conversations) => {
        if (requestId === latestRef.current) {
          setResult({ attempt: forAttempt, conversations, error: null });
        }
      },
      (error) => {
        if (requestId === latestRef.current) {
          setResult((previous) => ({ attempt: forAttempt, conversations: previous.conversations, error }));
        }
      }
    );
  }, []);

  useEffect(() => {
    const requestId = ++latestRef.current;
    getConversations().then(
      (conversations) => {
        if (requestId === latestRef.current) {
          setResult({ attempt, conversations, error: null });
        }
      },
      (error) => {
        if (requestId === latestRef.current) {
          setResult((previous) => ({ attempt, conversations: previous.conversations, error }));
        }
      }
    );
    return () => {
      latestRef.current += 1;
    };
  }, [attempt]);

  useEffect(() => {
    const refresh = () => load(attempt);
    const unsubscribers = LIVE_EVENTS.map((event) => subscribe(event, refresh));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [attempt, load, subscribe]);

  const status =
    result.attempt !== attempt
      ? 'loading'
      : result.error && result.conversations.length === 0
        ? 'error'
        : 'ready';

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { conversations: result.conversations, status, retry };
}