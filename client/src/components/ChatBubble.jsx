import { useAuth } from '../hooks/useAuth.js';
import { useChat } from '../hooks/useChat.js';
import { ChatIcon } from './Icons.jsx';
import './ChatBubble.css';

export default function ChatBubble() {
  const { user } = useAuth();
  const { unread, pulse, isOpen, toggleChat } = useChat();

  if (!user) return null;

  const badge = unread > 99 ? '99+' : String(unread);
  const label = isOpen
    ? 'Close chat'
    : unread > 0
      ? `Open chat, ${unread} unread conversation${unread === 1 ? '' : 's'}`
      : 'Open chat';

  return (
    <button
      id="chat-bubble"
      type="button"
      onPointerEnter={() => import('./ChatWindow.jsx')}
      onFocus={() => import('./ChatWindow.jsx')}
      className={`chat-bubble${isOpen ? ' chat-bubble--open' : ''}`}
      onClick={(event) => {
        event.currentTarget.focus();
        toggleChat();
      }}
      aria-label={label}
      aria-expanded={isOpen}
    >
      <span key={pulse} className={`chat-bubble__icon${pulse > 0 ? ' chat-bubble__icon--pulse' : ''}`}>
        <ChatIcon />
      </span>
      {unread > 0 && (
        <span className="chat-bubble__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </button>
  );
}