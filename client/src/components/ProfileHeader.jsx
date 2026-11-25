import Button from './Button.jsx';
import { PencilIcon } from './Icons.jsx';
import { formatMonthYear, formatRegionName } from '../utils/format.js';
import { initials } from '../utils/user.js';

function ProfileHeader({ profile, onEdit }) {
  const name = `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim() || profile.username;
  const place = [profile.city, profile.country ? formatRegionName(profile.country) : null]
    .filter(Boolean)
    .join(', ');
  const joined = formatMonthYear(profile.joinedAt);

  const meta = [`@${profile.username}`, place, joined ? `Joined ${joined}` : null].filter(Boolean);

  return (
    <header className="profile-header">
      <span className="profile-header__avatar" aria-hidden="true">
        {initials(profile)}
      </span>

      <div className="profile-header__body">
        <p className="eyebrow">Profile</p>
        <h1 className="profile-header__name">{name}</h1>

        <p className="profile-header__meta">
          {meta.map((part) => (
            <span key={part}>{part}</span>
          ))}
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

      {profile.isOwn && (
        <Button variant="secondary" className="profile-header__edit" onClick={() => onEdit('profile')}>
          <PencilIcon size={18} />
          Edit profile
        </Button>
      )}
    </header>
  );
}

export default ProfileHeader;