import { useParams } from 'react-router';
import Button from '../components/Button.jsx';
import ProfileHeader from '../components/ProfileHeader.jsx';
import ProfileOverview from '../components/ProfileOverview.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useProfile } from '../hooks/useProfile.js';
import ProfileReviews from '../components/ProfileReviews.jsx';
import { useState } from 'react';
import ProfileDrawer from '../components/ProfileDrawer.jsx';
import ProfileBackdrop from '../components/ProfileBackdrop.jsx';
import ProfileFriends from '../components/ProfileFriends.jsx';
import '../components/MovieCard.css';
import './ProfilePage.css';
import './TitleDetailsPage.css';

function ProfileSkeleton() {
  return (
    <div className="container profile" aria-busy="true">
      <p className="visually-hidden" role="status">
        Loading profile…
      </p>
      <div className="profile-header" aria-hidden="true">
        <span className="skeleton profile-header__avatar" />
        <div className="profile-header__body" style={{ flex: 1 }}>
          <span className="skeleton skeleton--line" style={{ width: '5rem' }} />
          <span className="skeleton skeleton--line" style={{ width: '16rem', height: '2.5rem', maxWidth: '100%' }} />
          <span className="skeleton skeleton--line" style={{ width: '22rem', maxWidth: '100%' }} />
        </div>
      </div>
      <div className="profile-stats" aria-hidden="true">
        <span className="skeleton profile-stat" style={{ height: '5.5rem' }} />
        <span className="skeleton profile-stat" style={{ height: '5.5rem' }} />
      </div>
    </div>
  );
}

function ProfilePage() {
  const { username } = useParams();
  const { profile, status, reload, update, refreshSilently } = useProfile(username);
  const [editSection, setEditSection] = useState(null);

  let pageTitle = 'Profile';
  if (status === 'ready') {
    const name = `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim();
    pageTitle = name ? `${name} (@${profile.username})` : `@${profile.username}`;
  } else if (status === 'not-found') {
    pageTitle = 'Profile not found';
  }
  useDocumentTitle(pageTitle);

  function openEditor(section) {
    setEditSection(section);
  }

  if (status === 'loading') return <ProfileSkeleton />;

  if (status === 'not-found') {
    return (
      <section className="container title-page__message">
        <h1>We couldn’t find this profile</h1>
        <p>The username may be wrong, or the account may no longer exist.</p>
        <div className="title-page__actions">
          <Button to="/">Back to discover</Button>
        </div>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="container title-page__message">
        <h1>Something went wrong</h1>
        <p>We couldn’t load this profile right now.</p>
        <div className="title-page__actions">
          <Button onClick={reload}>Try again</Button>
          <Button to="/" variant="secondary">
            Back to discover
          </Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="profile-page">
        <ProfileBackdrop favoriteTitle={profile.favoriteTitle} />

        <div className="container profile">
          <ProfileHeader profile={profile} onEdit={openEditor} onFriendChange={update} onRefresh={refreshSilently}/>
          <ProfileOverview profile={profile} onEdit={openEditor} />
          <ProfileFriends key={`${profile.username}:${profile.stats.friends}`} profile={profile} />
          <ProfileReviews key={profile.username} profile={profile} />
        </div>
      </div>

      {editSection && profile.isOwn && (
        <ProfileDrawer profile={profile} section={editSection} onSaved={reload} onClose={() => setEditSection(null)}/>
      )}
    </>
  );

}

export default ProfilePage;