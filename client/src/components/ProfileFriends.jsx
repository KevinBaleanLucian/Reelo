import { Link } from 'react-router';
import Button from './Button.jsx';
import FriendCard, { FriendCardSkeleton } from './FriendCard.jsx';
import { ArrowUpRightIcon } from './Icons.jsx';
import { useFriends } from '../hooks/useFriends.js';
import './FriendCard.css';
import './MovieCard.css';

const PREVIEW = 6;

function ProfileFriends({ profile }) {
  const { status, friends, totalResults, retry } = useFriends(profile.username);
  const count = status === 'ready' ? totalResults : profile.stats.friends;

  if (!profile.isOwn && profile.stats.friends === 0) return null;

  const allLink = `/profile/${encodeURIComponent(profile.username)}/friends`;

  return (
    <section className="profile-friends" aria-labelledby="profile-friends-title">
      <div className="profile-reviews__bar">
        <h2 id="profile-friends-title" className="profile-reviews__title">
          Friends <span className="profile-reviews__count">· {count}</span>
        </h2>
        {count > PREVIEW && (
          <Link to={allLink} className="title-row__link">
            See all
            <ArrowUpRightIcon size={16} />
          </Link>
        )}
      </div>

      {status === 'loading' && (
        <div className="friend-grid" aria-busy="true">
          {Array.from({ length: Math.min(PREVIEW, Math.max(profile.stats.friends, 2)) }, (_, i) => (
            <FriendCardSkeleton key={i} />
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="reviews__message" role="alert">
          <p>We couldn’t load the friends list.</p>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {status === 'ready' && friends.length === 0 && (
        <p className="reviews__message">
          You haven’t added any friends yet. Find people through the reviews they write.
        </p>
      )}

      {status === 'ready' && friends.length > 0 && (
        <ul className="friend-grid">
          {friends.slice(0, PREVIEW).map((friend) => (
            <li key={friend.username}>
              <FriendCard friend={friend} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ProfileFriends;