import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { useChatThread } from '../hooks/useChatThread.js';
import { personInitials, personName } from '../utils/people.js';
import { dayLabel, isSameDay, messageTime } from '../utils/chat.js';
import ChatComposer from './ChatComposer.jsx';
import { ChevronLeftIcon,TrashIcon,XIcon} from './Icons.jsx';
import './ChatThread.css';

const STICK_DISTANCE = 80;
const LOAD_OLDER_DISTANCE = 120;

export default function ChatThread({ username, onBack, onClose, onNavigate }) {
  const { user } = useAuth();
  const me = user.username;
  const thread = useChatThread(username, me);
  const { status, conversation, messages, hasMore, olderStatus, error, pending, typing, deleteErrorId } = thread;

  const [confirmingId, setConfirmingId] = useState(null);
  const bodyRef = useRef(null);
  const stickRef = useRef(true);
  const anchorRef = useRef(null);

  const person = conversation?.with ?? { username };
  const name = personName(person);
  const notFound = error?.response?.status === 404;
  const hasContent = messages.length > 0 || pending.length > 0;

  const lastMine = messages.findLast((message) => message.sender === me && !message.deleted);
  const seen =
    lastMine !== undefined &&
    conversation?.theirLastReadId != null &&
    conversation.theirLastReadId >= lastMine.id;

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || status !== 'ready') return;

    const anchor = anchorRef.current;
    if (anchor && messages[0]?.id !== anchor.firstId) {
      body.scrollTop = body.scrollHeight - anchor.fromBottom;
      anchorRef.current = null;
    } else if (stickRef.current) {
      body.scrollTop = body.scrollHeight;
    }
  }, [messages, pending, typing, status]);

  function startOlder() {
    const body = bodyRef.current;
    if (!body) return;
    anchorRef.current = { firstId: messages[0]?.id, fromBottom: body.scrollHeight - body.scrollTop };
    if (!thread.loadOlder()) anchorRef.current = null;
  }

  function handleScroll() {
    const body = bodyRef.current;
    stickRef.current = body.scrollHeight - body.scrollTop - body.clientHeight < STICK_DISTANCE;
    if (body.scrollTop < LOAD_OLDER_DISTANCE && hasMore && olderStatus === 'idle') startOlder();
  }

  function handleSend(body) {
    stickRef.current = true;
    thread.send(body);
  }

  function confirmDelete(message) {
    setConfirmingId(null);
    thread.remove(message);
  }

  return (
    <>
      <header className="chat-widget__header">
        <button type="button" className="chat-widget__icon-button" onClick={onBack} aria-label="Back to chats">
          <ChevronLeftIcon />
        </button>

        <Link to={`/profile/${encodeURIComponent(username)}`} className="chat-thread__person" onClick={onNavigate}>
          <span className="chat-avatar chat-avatar--small" aria-hidden="true">
            {personInitials(person)}
          </span>
          <span className="chat-thread__names">
            <span id="chat-widget-title" className="chat-widget__title">
              {name}
            </span>
            <span className="chat-thread__username">@{person.username}</span>
          </span>
        </Link>

        <button type="button" className="chat-widget__icon-button" onClick={onClose} aria-label="Close chat">
          <XIcon />
        </button>
      </header>

      <div ref={bodyRef} className="chat-widget__body chat-thread__body" onScroll={handleScroll}>
        {status === 'loading' && (
          <p className="chat-widget__state" role="status">
            Loading messages…
          </p>
        )}

        {status === 'error' && (
          <div className="chat-widget__state" role="alert">
            <p>{notFound ? 'This user doesn’t exist.' : 'We couldn’t load this conversation.'}</p>
            {!notFound && (
              <button type="button" className="chat-widget__retry" onClick={thread.retry}>
                Try again
              </button>
            )}
          </div>
        )}

        {status === 'ready' && !hasContent && (
          <div className="chat-widget__state">
            <span className="chat-avatar chat-avatar--large" aria-hidden="true">
              {personInitials(person)}
            </span>
            <p>{conversation.canMessage ? `Say hi to ${name}!` : 'No messages yet.'}</p>
          </div>
        )}

        {status === 'ready' && hasContent && (
          <>
            {hasMore && (
              <div className="chat-thread__older">
                {olderStatus === 'loading' ? (
                  <span role="status">Loading earlier messages…</span>
                ) : (
                  <button type="button" className="chat-thread__older-button" onClick={startOlder}>
                    {olderStatus === 'error' ? 'Couldn’t load. Try again' : 'Load earlier messages'}
                  </button>
                )}
              </div>
            )}

            <ol className="chat-thread__messages" aria-label={`Messages with ${name}`}>
              {messages.map((message, index) => {
                const previous = messages[index - 1];
                const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt);
                const mine = message.sender === me;
                const canDelete = mine && !message.deleted;

                return (
                  <li key={message.id} className="chat-thread__item">
                    {newDay && (
                      <div className="chat-thread__day">
                        <span>{dayLabel(message.createdAt)}</span>
                      </div>
                    )}

                    <div
                      className={`chat-message${mine ? ' chat-message--mine' : ''}${
                        message.deleted ? ' chat-message--deleted' : ''
                      }`}
                    >
                      {message.sender === null && <span className="chat-message__author">Deleted user</span>}

                      <div className="chat-message__row">
                        {canDelete &&
                          (confirmingId === message.id ? (
                            <span className="chat-message__confirm">
                              <button
                                type="button"
                                className="chat-message__action chat-message__action--danger"
                                onClick={() => confirmDelete(message)}
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                className="chat-message__action"
                                onClick={() => setConfirmingId(null)}
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="chat-message__menu"
                              onClick={() => setConfirmingId(message.id)}
                              aria-label="Delete message"
                            >
                              <TrashIcon size={16} />
                            </button>
                          ))}

                        <p className="chat-message__bubble">
                          {mine && <span className="visually-hidden">You: </span>}
                          {message.deleted ? 'Message deleted' : message.body}
                        </p>
                      </div>

                      <span className="chat-message__meta">
                        <time dateTime={message.createdAt}>{messageTime(message.createdAt)}</time>
                        {message.id === lastMine?.id && <span>· {seen ? 'Seen' : 'Sent'}</span>}
                      </span>

                      {deleteErrorId === message.id && (
                        <span className="chat-message__failed" role="alert">
                          Couldn’t delete.
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}

              {pending.map((item) => (
                <li key={item.key} className="chat-thread__item">
                  <div className={`chat-message chat-message--mine chat-message--${item.status}`}>
                    <p className="chat-message__bubble">
                      <span className="visually-hidden">You: </span>
                      {item.body}
                    </p>

                    {item.status === 'sending' ? (
                      <span className="chat-message__meta">Sending…</span>
                    ) : (
                      <span className="chat-message__failed" role="alert">
                        {item.error}
                        {item.canRetry && (
                          <button type="button" onClick={() => thread.retrySend(item.key)}>
                            Retry
                          </button>
                        )}
                        <button type="button" onClick={() => thread.discard(item.key)}>
                          Remove
                        </button>
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}

        {typing && (
          <p className="chat-thread__typing" aria-live="polite">
            {person.firstName || person.username} is typing
            <span className="chat-thread__dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        )}
      </div>

      {status === 'ready' &&
        (conversation.canMessage ? (
          <ChatComposer onSend={handleSend} onTyping={thread.notifyTyping} name={name} />
        ) : (
          <footer className="chat-thread__footer chat-thread__notice">You can only message friends.</footer>
        ))}
    </>
  );
}