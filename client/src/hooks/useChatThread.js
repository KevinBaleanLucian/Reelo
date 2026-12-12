import { useCallback, useEffect, useReducer, useRef } from 'react';
import { useChat } from './useChat.js';
import {deleteMessage,getConversationWith,getMessages,markRead,sendMessage,} from '../services/chatApi.js';

const TYPING_TIMEOUT = 3500;
const TYPING_THROTTLE = 2000;

const initialState = {
  status: 'loading',
  attempt: 0,
  conversation: null,
  messages: [],
  hasMore: false,
  olderStatus: 'idle',
  error: null,
  pending: [],
  typing: false,
  deleteErrorId: null,
};

function sortById(messages) {
  return [...messages].sort((a, b) => a.id - b.id);
}

function addMessage(messages, message) {
  if (messages.some((item) => item.id === message.id)) return messages;
  return sortById([...messages, message]);
}

function reducer(state, action) {
  switch (action.type) {
    case 'loaded':
      return {
        ...state,
        status: 'ready',
        conversation: action.conversation,
        messages: action.messages,
        hasMore: action.hasMore,
        olderStatus: 'idle',
        error: null,
        typing: false,
      };

    case 'failed':
      return state.status === 'ready' ? state : { ...state, status: 'error', error: action.error };

    case 'retry':
      return { ...state, status: 'loading', attempt: state.attempt + 1 };

    case 'reload':
      return { ...state, attempt: state.attempt + 1 };

    case 'olderStart':
      return { ...state, olderStatus: 'loading' };

    case 'olderLoaded': {
      const known = new Set(state.messages.map((message) => message.id));
      const older = action.messages.filter((message) => !known.has(message.id));
      return {
        ...state,
        messages: sortById([...older, ...state.messages]),
        hasMore: action.hasMore,
        olderStatus: 'idle',
      };
    }

    case 'olderFailed':
      return { ...state, olderStatus: 'error' };

    case 'incoming': {
      if (state.status !== 'ready') return state;
      const { message } = action;
      const id = state.conversation.id;
      const belongs = id !== null ? message.conversationId === id : message.sender === action.username;
      if (!belongs) return state;

      return {
        ...state,
        conversation: { ...state.conversation, id: message.conversationId },
        messages: addMessage(state.messages, message),
        typing: message.sender === action.username ? false : state.typing,
      };
    }

    case 'deleted': {
      if (state.conversation?.id !== action.conversationId) return state;
      return {
        ...state,
        messages: state.messages.map((message) =>
          message.id === action.messageId ? { ...message, body: null, deleted: true } : message
        ),
      };
    }

    case 'seen': {
      if (!state.conversation || state.conversation.id !== action.conversationId) return state;
      const current = state.conversation.theirLastReadId ?? 0;
      if (action.lastReadId <= current) return state;
      return { ...state, conversation: { ...state.conversation, theirLastReadId: action.lastReadId } };
    }

    case 'typing':
      if (!state.conversation?.id || state.conversation.id !== action.conversationId) return state;
      return state.typing ? state : { ...state, typing: true };

    case 'typingStop':
      return state.typing ? { ...state, typing: false } : state;

    case 'sendStart':
      return {
        ...state,
        pending: [...state.pending, { key: action.key, body: action.body, status: 'sending', error: null, canRetry: false }],
      };

    case 'sendRetry':
      return {
        ...state,
        pending: state.pending.map((item) =>
          item.key === action.key ? { ...item, status: 'sending', error: null } : item
        ),
      };

    case 'sent':
      return {
        ...state,
        pending: state.pending.filter((item) => item.key !== action.key),
        messages: addMessage(state.messages, action.message),
        conversation: state.conversation
          ? { ...state.conversation, id: action.message.conversationId }
          : state.conversation,
      };

    case 'sendFailed': {
      const notFriends = action.status === 403;
      const tooFast = action.status === 429;

      let error = 'Not sent.';
      if (notFriends) error = 'Not sent. You can only message friends.';
      else if (tooFast) error = `Not sent. ${action.message ?? 'You’re sending messages too fast.'}`;

      return {
        ...state,
        conversation:
          notFriends && state.conversation ? { ...state.conversation, canMessage: false } : state.conversation,
        pending: state.pending.map((item) =>
          item.key === action.key
            ? {
                ...item,
                status: 'failed',
                error,
                canRetry: !notFriends && action.status !== 400,
              }
            : item
        ),
      };
    }

    case 'discard':
      return { ...state, pending: state.pending.filter((item) => item.key !== action.key) };

    case 'deleteStart':
      return {
        ...state,
        deleteErrorId: null,
        messages: state.messages.map((message) =>
          message.id === action.messageId ? { ...message, body: null, deleted: true } : message
        ),
      };

    case 'deleteFailed':
      return {
        ...state,
        deleteErrorId: action.message.id,
        messages: state.messages.map((message) => (message.id === action.message.id ? action.message : message)),
      };

    default:
      return state;
  }
}

export function useChatThread(username, me) {
  const { subscribe, emit } = useChat();
  const [state, dispatch] = useReducer(reducer, initialState);
  const aliveRef = useRef(true);
  const localRef = useRef(0);
  const typingTimerRef = useRef(null);
  const lastTypingRef = useRef(0);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    getConversationWith(username)
      .then(async (conversation) => {
        const page = conversation.id
          ? await getMessages(conversation.id)
          : { messages: [], hasMore: false };
        return { conversation, page };
      })
      .then(
        ({ conversation, page }) => {
          if (active) dispatch({ type: 'loaded', conversation, ...page });
        },
        (error) => {
          if (active) dispatch({ type: 'failed', error });
        }
      );

    return () => {
      active = false;
    };
  }, [username, state.attempt]);

  useEffect(() => {
    const unsubscribers = [
      subscribe('chat:message', (message) => dispatch({ type: 'incoming', message, username })),
      subscribe('chat:deleted', (data) => dispatch({ type: 'deleted', ...data })),
      subscribe('chat:seen', (data) => dispatch({ type: 'seen', ...data })),
      subscribe('chat:resync', () => dispatch({ type: 'reload' })),
      subscribe('chat:typing', (data) => {
        if (data.username !== username) return;
        dispatch({ type: 'typing', conversationId: data.conversationId });
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => dispatch({ type: 'typingStop' }), TYPING_TIMEOUT);
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      clearTimeout(typingTimerRef.current);
    };
  }, [subscribe, username]);

  const conversationId = state.conversation?.id ?? null;
  const lastIncomingId = state.messages.findLast((message) => message.sender !== me)?.id ?? null;

  useEffect(() => {
    if (!conversationId || !lastIncomingId) return undefined;

    const send = () => {
      if (document.visibilityState === 'visible') {
        markRead(conversationId, lastIncomingId).catch(() => {});
      }
    };

    send();
    document.addEventListener('visibilitychange', send);
    return () => document.removeEventListener('visibilitychange', send);
  }, [conversationId, lastIncomingId]);

  const loadOlder = useCallback(() => {
    const before = state.messages[0]?.id;
    if (state.status !== 'ready' || !state.hasMore || state.olderStatus === 'loading') return false;
    if (!conversationId || !before) return false;

    dispatch({ type: 'olderStart' });
    getMessages(conversationId, before).then(
      (page) => {
        if (aliveRef.current) dispatch({ type: 'olderLoaded', ...page });
      },
      () => {
        if (aliveRef.current) dispatch({ type: 'olderFailed' });
      }
    );
    return true;
  }, [state.status, state.hasMore, state.olderStatus, state.messages, conversationId]);

  const deliver = useCallback(
    (key, body) => {
      sendMessage(username, body).then(
        (message) => {
          if (aliveRef.current) dispatch({ type: 'sent', key, message });
        },
        (error) => {
          if (aliveRef.current) dispatch({ type: 'sendFailed', key, status: error.response?.status,message: error.response?.data?.message, });
        }
      );
    },
    [username]
  );

  const send = useCallback(
    (body) => {
      const key = `local-${++localRef.current}`;
      lastTypingRef.current = 0;
      dispatch({ type: 'sendStart', key, body });
      deliver(key, body);
    },
    [deliver]
  );

  const retrySend = useCallback(
    (key) => {
      const item = state.pending.find((pending) => pending.key === key);
      if (!item) return;
      dispatch({ type: 'sendRetry', key });
      deliver(key, item.body);
    },
    [state.pending, deliver]
  );

  const discard = useCallback((key) => dispatch({ type: 'discard', key }), []);

  const remove = useCallback((message) => {
    dispatch({ type: 'deleteStart', messageId: message.id });
    deleteMessage(message.id).catch(() => {
      if (aliveRef.current) dispatch({ type: 'deleteFailed', message });
    });
  }, []);

  const notifyTyping = useCallback(() => {
    if (!conversationId) return;
    const now = Date.now();
    if (now - lastTypingRef.current < TYPING_THROTTLE) return;
    lastTypingRef.current = now;
    emit('chat:typing', { conversationId });
  }, [conversationId, emit]);

  const retry = useCallback(() => dispatch({ type: 'retry' }), []);

  return { ...state, loadOlder, retry, send, retrySend, discard, remove, notifyTyping };
}