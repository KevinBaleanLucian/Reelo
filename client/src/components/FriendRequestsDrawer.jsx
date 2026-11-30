import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Button from './Button.jsx';
import { FriendCardSkeleton } from './FriendCard.jsx';
import { XIcon } from './Icons.jsx';
import { useFriendRequests } from '../hooks/useFriendRequests.js';
import { useToast } from '../hooks/useToast.js';
import { acceptFriendRequest, declineFriendRequest, removeFriend } from '../services/friendApi.js';
import { formatFullDate, formatRelativeDate } from '../utils/format.js';
import { lockScroll } from '../utils/scrollLock.js';
import { initials } from '../utils/user.js';
import './AuthDrawer.css';
import './FriendCard.css';
import './MovieCard.css';
import './FriendRequestsDrawer.css';

const CLOSE_MS = 200;

function displayName(person) {
  return `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim() || person.username;
}

function RequestRow({ person, children }) {
  return (
    <li className="request-row">
      <span className="friend-card__avatar" aria-hidden="true">
        {initials(person)}
      </span>

      <div className="request-row__text">
        <Link to={`/profile/${encodeURIComponent(person.username)}`} className="request-row__name">
          {displayName(person)}
        </Link>
        <span className="request-row__meta">
          @{person.username} ·{' '}
          <time dateTime={person.sentAt} title={formatFullDate(person.sentAt)}>
            {formatRelativeDate(person.sentAt)}
          </time>
        </span>
      </div>

      <div className="request-row__actions">{children}</div>
    </li>
  );
}

function FriendRequestsDrawer({ onClose }) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const timerRef = useRef(null);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(null);

  const { requests, loaded, failed, refresh, removeIncoming, removeOutgoing } = useFriendRequests();
  const { show } = useToast();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    const unlock = lockScroll();
    panelRef.current?.focus({ preventScroll: true });
    refresh();

    return () => {
      clearTimeout(timerRef.current);
      unlock();
      if (dialog.open) dialog.close();
    };
  }, [refresh]);

  function requestClose() {
    if (closing) return;
    setClosing(true);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timerRef.current = setTimeout(onClose, reduceMotion ? 0 : CLOSE_MS);
  }

  async function run(person, action) {
    if (busy) return;
    setBusy(`${person.username}:${action}`);

    try {
      if (action === 'accept') {
        await acceptFriendRequest(person.username);
        removeIncoming(person.username);
        show(`You and ${displayName(person)} are now friends.`);
      } else if (action === 'decline') {
        await declineFriendRequest(person.username);
        removeIncoming(person.username);
        show('Request declined.');
      } else {
        await removeFriend(person.username);
        removeOutgoing(person.username);
        show('Request cancelled.');
      }
    } catch {
      show('We couldn’t update this request. Please try again.', { tone: 'error' });
      refresh();
    } finally {
      setBusy(null);
    }
  }

  const isBusy = (person, action) => busy === `${person.username}:${action}`;
  const rowBusy = (person) => Boolean(busy?.startsWith(`${person.username}:`));
  const { incoming, outgoing } = requests;

  return (
    <dialog
      ref={dialogRef}
      className={`auth-drawer requests-drawer ${closing ? 'auth-drawer--closing' : ''}`.trim()}
      aria-labelledby="requests-drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <button
        type="button"
        className="auth-drawer__backdrop"
        tabIndex={-1}
        aria-hidden="true"
        onClick={requestClose}
      />

      <div ref={panelRef} tabIndex={-1} className="auth-drawer__panel">
        <header className="auth-drawer__header">
          <h2 id="requests-drawer-title" className="eyebrow requests-drawer__heading">
            Friend requests
          </h2>
          <button type="button" className="auth-drawer__close" aria-label="Close" onClick={requestClose}>
            <XIcon size={20} />
          </button>
        </header>

        <div className="auth-drawer__body">
          <div className="requests">
            {!loaded && !failed && (
              <div className="requests__list" aria-busy="true">
                <FriendCardSkeleton />
                <FriendCardSkeleton />
              </div>
            )}

            {failed && (
              <div className="requests__message" role="alert">
                <p>We couldn’t load your friend requests.</p>
                <Button variant="secondary" onClick={refresh}>
                  Try again
                </Button>
              </div>
            )}

            {loaded && incoming.length === 0 && outgoing.length === 0 && (
              <div className="requests__message">
                <p>No friend requests right now.</p>
                <p className="requests__hint">
                  Find people through the reviews they write, then add them from their profile.
                </p>
              </div>
            )}

            {loaded && incoming.length > 0 && (
              <section aria-labelledby="received-title" className="requests__section">
                <h3 id="received-title" className="requests__title">
                  Received <span className="requests__count">· {incoming.length}</span>
                </h3>
                <ul className="requests__list">
                  {incoming.map((person) => (
                    <RequestRow key={person.username} person={person}>
                      <Button aria-disabled={rowBusy(person)} onClick={() => run(person, 'accept')}>
                        {isBusy(person, 'accept') ? 'Accepting…' : 'Accept'}
                      </Button>
                      <Button
                        variant="secondary"
                        aria-disabled={rowBusy(person)}
                        onClick={() => run(person, 'decline')}
                      >
                        {isBusy(person, 'decline') ? 'Declining…' : 'Decline'}
                      </Button>
                    </RequestRow>
                  ))}
                </ul>
              </section>
            )}

            {loaded && outgoing.length > 0 && (
              <section aria-labelledby="sent-title" className="requests__section">
                <h3 id="sent-title" className="requests__title">
                  Sent <span className="requests__count">· {outgoing.length}</span>
                </h3>
                <ul className="requests__list">
                  {outgoing.map((person) => (
                    <RequestRow key={person.username} person={person}>
                      <Button
                        variant="secondary"
                        aria-disabled={rowBusy(person)}
                        onClick={() => run(person, 'cancel')}
                      >
                        {isBusy(person, 'cancel') ? 'Cancelling…' : 'Cancel'}
                      </Button>
                    </RequestRow>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

export default FriendRequestsDrawer;