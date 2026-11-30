import { Link } from 'react-router';
import { initials } from '../utils/user.js';
import './FriendCard.css';

function FriendCard({ friend }) {
  const name = `${friend.firstName ?? ''} ${friend.lastName ?? ''}`.trim() || friend.username;

  return (
    <Link to={`/profile/${encodeURIComponent(friend.username)}`} className="friend-card">
      <span className="friend-card__avatar" aria-hidden="true">
        {initials(friend)}
      </span>
      <span className="friend-card__text">
        <span className="friend-card__name">{name}</span>
        <span className="friend-card__handle">@{friend.username}</span>
      </span>
    </Link>
  );
}

export function FriendCardSkeleton() {
  return (
    <div className="friend-card" aria-hidden="true">
      <span className="skeleton friend-card__avatar" />
      <span className="friend-card__text" style={{ flex: 1 }}>
        <span className="skeleton skeleton--line" style={{ width: '70%' }} />
        <span className="skeleton skeleton--line" style={{ width: '45%', marginTop: 6 }} />
      </span>
    </div>
  );
}

export default FriendCard;