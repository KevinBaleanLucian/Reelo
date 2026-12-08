import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import Button from './Button.jsx';
import { CheckIcon, UserPlusIcon } from './Icons.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthLinkState } from '../hooks/useAuthLinkState.js';
import { useFriendRequests } from '../hooks/useFriendRequests.js';
import { useToast } from '../hooks/useToast.js';
import MessageButton from './MessageButton.jsx';
import {acceptFriendRequest,declineFriendRequest,removeFriend,sendFriendRequest,} from '../services/friendApi.js';
import './FriendButton.css';

function FriendButton({ profile, onChange, onRefresh }) {
  const { status: authStatus } = useAuth();
  const authState = useAuthLinkState();
  const navigate = useNavigate();
  const { show } = useToast();
  const { refresh: refreshRequests, removeIncoming } = useFriendRequests();

  const confirmId = useId();
  const [busy, setBusy] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const { username, friendship } = profile;
  const name = profile.firstName || `@${username}`;

  if (authStatus === 'loading' || profile.isOwn) return null;

  async function run(action, work, successMessage) {
    if (busy) return;
    setBusy(action);

    try {
      const status = await work(username);
      const wasFriends = friendship === 'friends';
      const isFriends = status === 'friends';

      onChange((current) => ({
        friendship: status,
        stats: {
          ...current.stats,
          friends: current.stats.friends + (isFriends && !wasFriends ? 1 : !isFriends && wasFriends ? -1 : 0),
        },
      }));

      if (friendship === 'incoming') removeIncoming(username);
      refreshRequests();
      onRefresh();
      setConfirming(false);
      show(typeof successMessage === 'function' ? successMessage(status) : successMessage);
    } catch (error) {
      const status = error.response?.status;
      show(
        status === 429
          ? error.response.data.message
          : 'We couldn’t update this friendship. Please try again.',
        { tone: 'error' }
      );
    } finally {
      setBusy(null);
    }
  }

  if (authStatus === 'anonymous') {
    return (
      <Button variant="secondary" onClick={() => navigate('/login', { state: authState })}>
        <UserPlusIcon size={18} />
        Add friend
      </Button>
    );
  }

  if (friendship === 'none') {
    return (
      <Button
        variant="secondary"
        aria-disabled={busy === 'send'}
        onClick={() =>
          run('send', sendFriendRequest, (status) =>
            status === 'friends' ? `You and ${name} are now friends.` : 'Friend request sent.'
          )
        }
      >
        <UserPlusIcon size={18} />
        {busy === 'send' ? 'Sending…' : 'Add friend'}
      </Button>
    );
  }

  if (friendship === 'outgoing') {
    return (
      <div className="friend-actions">
        <span className="friend-actions__state">
          <CheckIcon size={18} />
          Request sent
        </span>
        <button
          type="button"
          className="review-card__link"
          aria-disabled={busy === 'cancel'}
          onClick={() => run('cancel', removeFriend, 'Request cancelled.')}
        >
          {busy === 'cancel' ? 'Cancelling…' : 'Cancel request'}
        </button>
      </div>
    );
  }

  if (friendship === 'incoming') {
    return (
      <div className="friend-actions">
        <p className="friend-actions__note">{name} sent you a friend request</p>
        <div className="friend-actions__buttons">
          <Button
            aria-disabled={busy !== null}
            onClick={() => run('accept', acceptFriendRequest, `You and ${name} are now friends.`)}
          >
            {busy === 'accept' ? 'Accepting…' : 'Accept'}
          </Button>
          <Button
            variant="secondary"
            aria-disabled={busy !== null}
            onClick={() => run('decline', declineFriendRequest, 'Request declined.')}
          >
            {busy === 'decline' ? 'Declining…' : 'Decline'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="friend-actions">
      <div className="friend-actions__buttons">
        <Button
          variant="secondary"
          className="friend-actions__friends"
          aria-expanded={confirming}
          aria-controls={confirmId}
          onClick={() => setConfirming((current) => !current)}
        >
          <CheckIcon size={18} />
          Friends
        </Button>
        <MessageButton username={username} />
      </div>

      {confirming && (
        <div id={confirmId} className="friend-confirm" role="group" aria-label="Remove friend">
          <p>Remove {name} from your friends?</p>
          <div className="friend-actions__buttons">
            <Button
              className="review-form__danger"
              aria-disabled={busy === 'remove'}
              onClick={() => run('remove', removeFriend, `${name} was removed from your friends.`)}
            >
              {busy === 'remove' ? 'Removing…' : 'Remove'}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default FriendButton;