import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Button from './Button.jsx';
import { XIcon } from './Icons.jsx';
import { useFriendRequests } from '../hooks/useFriendRequests.js';
import { notificationKey, useNotificationList } from '../hooks/useNotificationList.js';
import { useToast } from '../hooks/useToast.js';
import { acceptFriendRequest, declineFriendRequest } from '../services/friendApi.js';
import { formatRelativeDate } from '../utils/format.js';
import { errorMessage } from '../utils/errors.js';
import { personInitials, personName } from '../utils/people.js';
import './NotificationPanel.css';

const profilePath = (username) => `/profile/${encodeURIComponent(username)}`;
const titlePath = (title) => `/title/${title.mediaType}/${title.tmdbId}`;
function NotificationText({ note, onNavigate }) {
  const name = (
    <Link to={profilePath(note.actor.username)} className="notification__link" onClick={onNavigate}>
      {personName(note.actor)}
    </Link>
  );

  if (note.type === 'friend_request') return <>{name} sent you a friend request</>;
  if (note.type === 'friend_accepted') return <>{name} accepted your friend request</>;

  const others = note.others > 0 ? ` and ${note.others} other${note.others === 1 ? '' : 's'}` : '';
  return (
    <>
      {name}
      {others} found your review of{' '}
      {note.review?.title ? (
        <Link to={titlePath(note.review.title)} className="notification__link notification__title" onClick={onNavigate}>
          {note.review.title.title}
        </Link>
      ) : (
        'a title'
      )}{' '}
      helpful
    </>
  );
}

export default function NotificationPanel({ onClose, onOpenRequests }) {
  const { items, status, retry, hide, isFresh } = useNotificationList();
  const { removeIncoming, refresh: refreshRequests } = useFriendRequests();
  const { show } = useToast();
  const [busy, setBusy] = useState({});
  const panelRef = useRef(null);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  async function respond(note, action) {
    const { username } = note.actor;
    const name = personName(note.actor);
    setBusy((current) => ({ ...current, [username]: action }));

    try {
      if (action === 'accept') await acceptFriendRequest(username);
      else await declineFriendRequest(username);

      hide(note);
      removeIncoming(username);
      refreshRequests();
      show(action === 'accept' ? `You and ${name} are now friends.` : 'Request declined.');
    } catch (error){
      show(errorMessage(error, 'We couldn’t update this friendship. Please try again.'), {tone: 'error'});
    } finally {
      setBusy((current) => {
        const next = { ...current };
        delete next[username];
        return next;
      });
    }
  }

  return (
    <section
      ref={panelRef}
      className="notification-panel"
      role="dialog"
      aria-labelledby="notification-panel-title"
      tabIndex={-1}
    >
      <header className="notification-panel__header">
        <h2 id="notification-panel-title" className="notification-panel__title">
          Notifications
        </h2>
        <button type="button" className="notification-panel__close" onClick={onClose} aria-label="Close notifications">
          <XIcon />
        </button>
      </header>

      <div className="notification-panel__body">
        {status === 'loading' && (
          <p className="notification-panel__state" role="status">
            Loading notifications…
          </p>
        )}

        {status === 'error' && (
          <div className="notification-panel__state" role="alert">
            <p>We couldn’t load your notifications.</p>
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && items.length === 0 && (
          <p className="notification-panel__state">You’re all caught up.</p>
        )}

        {status === 'ready' && items.length > 0 && (
          <ul className="notification-list">
            {items.map((note) => {
              const fresh = isFresh(note);
              const action = busy[note.actor.username];

              return (
                <li key={notificationKey(note)} className={`notification${fresh ? ' notification--fresh' : ''}`}>
                  <span className="notification__avatar" aria-hidden="true">
                    {personInitials(note.actor)}
                  </span>

                  <div className="notification__main">
                    <p className="notification__text">
                      {fresh && <span className="visually-hidden">New: </span>}
                      <NotificationText note={note} onNavigate={onClose} />
                    </p>
                    <time className="notification__time" dateTime={note.createdAt}>
                      {formatRelativeDate(note.createdAt)}
                    </time>

                    {note.type === 'friend_request' && (
                      <div className="notification__actions">
                        <Button
                          className="notification__button"
                          aria-disabled={Boolean(action)}
                          onClick={() => !action && respond(note, 'accept')}
                        >
                          {action === 'accept' ? 'Accepting…' : 'Accept'}
                        </Button>
                        <Button
                          variant="secondary"
                          className="notification__button"
                          aria-disabled={Boolean(action)}
                          onClick={() => !action && respond(note, 'decline')}
                        >
                          {action === 'decline' ? 'Declining…' : 'Decline'}
                        </Button>
                      </div>
                    )}
                  </div>

                  {fresh && <span className="notification__dot" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="notification-panel__footer">
        <button type="button" className="notification-panel__footer-link" onClick={onOpenRequests}>
          See all friend requests
        </button>
      </footer>
    </section>
  );
}