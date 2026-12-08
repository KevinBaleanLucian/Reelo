import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { useChat } from '../hooks/useChat.js';
import ChatConversationList from './ChatConversationList.jsx';
import ChatThread from './ChatThread.jsx';
import './ChatWidget.css';

const PHONE_QUERY = '(max-width: 640px)';

function focusBubble() {
  requestAnimationFrame(() => document.getElementById('chat-bubble')?.focus());
}

function ChatWindow() {
  const { target, openRequest, closeChat } = useChat();
  const [selection, setSelection] = useState({ request: openRequest, username: target });
  const panelRef = useRef(null);

  const activeUsername = selection.request === openRequest ? selection.username : target;

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  function select(username) {
    setSelection({ request: openRequest, username });
  }

  function close() {
    closeChat();
    focusBubble();
  }

  function closeOnPhone() {
    if (window.matchMedia(PHONE_QUERY).matches) closeChat();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  }

  return (
    <section
      ref={panelRef}
      className="chat-widget"
      role="dialog"
      aria-modal="false"
      aria-labelledby="chat-widget-title"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      {activeUsername ? (
        <ChatThread
          key={activeUsername}
          username={activeUsername}
          onBack={() => select(null)}
          onClose={close}
          onNavigate={closeOnPhone}
        />
      ) : (
        <ChatConversationList onSelect={select} onClose={close} onNavigate={closeOnPhone} />
      )}
    </section>
  );
}

export default function ChatWidget() {
  const { user } = useAuth();
  const { isOpen } = useChat();

  if (!user || !isOpen) return null;
  return <ChatWindow />;
}