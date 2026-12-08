import { Link } from 'react-router';
import Button from './Button.jsx';
import FriendButton from './FriendButton.jsx';
import { PencilIcon } from './Icons.jsx';
import { formatMonthYear, formatRegionName } from '../utils/format.js';
import { initials } from '../utils/user.js';

function ProfileHeader({ profile, onEdit, onFriendChange, onRefresh }) {
  const name = `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim() || profile.username;
  const place = [profile.city, profile.country ? formatRegionName(profile.country) : null]
    .filter(Boolean)
    .join(', ');
  const joined = formatMonthYear(profile.joinedAt);
  const friends = profile.stats.friends;

  return (
    <header className="profile-header">
      <span className="profile-header__avatar" aria-hidden="true">
        {initials(profile)}
      </span>

      <div className="profile-header__body">
        <p className="eyebrow">Profile</p>
        <h1 className="profile-header__name">{name}</h1>

        <p className="profile-header__meta">
          <span>@{profile.username}</span>
          <Link to={`/profile/${encodeURIComponent(profile.username)}/friends`} className="profile-header__friends">
            {friends} {friends === 1 ? 'friend' : 'friends'}
          </Link>
          {place && <span>{place}</span>}
          {joined && <span>Joined {joined}</span>}
        </p>

        {profile.bio ? (
          <p className="profile-header__bio">{profile.bio}</p>
        ) : (
          profile.isOwn && (
            <button type="button" className="review-card__link" onClick={() => onEdit('bio')}>
              Add a short bio
            </button>
          )
        )}
      </div>

      <div className="profile-header__actions">
        {profile.isOwn ? (
          <Button variant="secondary" onClick={() => onEdit('profile')}>
            <PencilIcon size={18} />
            Edit profile
          </Button>
        ) : (
          
          <FriendButton profile={profile} onChange={onFriendChange} onRefresh={onRefresh} />
        )}
      </div>
    </header>
  );
}

export default ProfileHeader;