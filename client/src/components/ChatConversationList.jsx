import { Link } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { useConversations } from '../hooks/useConversations.js';
import { formatRelativeDate } from '../utils/format.js';
import { XIcon } from './Icons.jsx';
import { personInitials,personName } from '../utils/people.js';


function preview(lastMessage, me) {
  if (lastMessage.deleted) return <em>Message deleted</em>;
  return lastMessage.sender === me ? `You: ${lastMessage.body}` : lastMessage.body;
}

export default function ChatConversationList({ onSelect, onClose, onNavigate }) {
  const { user } = useAuth();
  const { conversations, status, retry } = useConversations();

  return (
    <>
      <header className="chat-widget__header">
        <h2 id="chat-widget-title" className="chat-widget__title">
          Chats
        </h2>
        <button type="button" className="chat-widget__icon-button" onClick={onClose} aria-label="Close chat">
          <XIcon />
        </button>
      </header>

      <div className="chat-widget__body">
        {status === 'loading' && (
          <p className="chat-widget__state" role="status">
            Loading your chats…
          </p>
        )}

        {status === 'error' && (
          <div className="chat-widget__state" role="alert">
            <p>We couldn’t load your chats.</p>
            <button type="button" className="chat-widget__retry" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && conversations.length === 0 && (
          <div className="chat-widget__state">
            <p>No conversations yet.</p>
            <p className="chat-widget__hint">
              Open a friend’s profile and press <strong>Message</strong> to start one.
            </p>
            <Link
              to={`/profile/${user.username}/friends`}
              className="chat-widget__link"
              onClick={onNavigate}
            >
              See your friends
            </Link>
          </div>
        )}

        {status === 'ready' && conversations.length > 0 && (
          <ul className="chat-list">
            {conversations.map((conversation) => {
              const { with: person, lastMessage, unread } = conversation;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    className={`chat-item${unread > 0 ? ' chat-item--unread' : ''}`}
                    onClick={() => onSelect(person.username)}
                  >
                    <span className="chat-avatar" aria-hidden="true">
                      {personInitials(person)}
                    </span>
                    <span className="chat-item__main">
                      <span className="chat-item__top">
                        <span className="chat-item__name">{personName(person)}</span>
                        <time className="chat-item__time" dateTime={lastMessage.createdAt}>
                          {formatRelativeDate(lastMessage.createdAt)}
                        </time>
                      </span>
                      <span className="chat-item__preview">{preview(lastMessage, user.username)}</span>
                    </span>
                    {unread > 0 && (
                      <span className="chat-item__count">
                        {unread > 99 ? '99+' : unread}
                        <span className="visually-hidden"> unread</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}