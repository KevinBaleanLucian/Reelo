import { Link, useParams } from 'react-router';
import Button from '../components/Button.jsx';
import FriendCard, { FriendCardSkeleton } from '../components/FriendCard.jsx';
import { ArrowLeftIcon, UserPlusIcon } from '../components/Icons.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useFriends } from '../hooks/useFriends.js';
import '../components/FriendCard.css';
import '../components/MovieCard.css';
import '../components/ReviewsSection.css';
import './FriendsPage.css';
import './TitleDetailsPage.css';

const FIND_FRIENDS = '/search?tab=people';

function FriendsPage() {
  const { username } = useParams();
  const { user } = useAuth();
  const friends = useFriends(username);

  const isOwn = Boolean(user) && user.username.toLowerCase() === username.toLowerCase();

  useDocumentTitle(friends.status === 'not-found' ? 'Profile not found' : `Friends of @${username}`);

  const profileLink = `/profile/${encodeURIComponent(username)}`;

  if (friends.status === 'not-found') {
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

  return (
    <div className="container friends-page">
      <Link to={profileLink} className="friends-page__back">
        <ArrowLeftIcon size={18} />
        Back to profile
      </Link>

      <header className="friends-page__header">
        <div>
          <p className="eyebrow">@{username}</p>
          <h1 className="friends-page__title">Friends</h1>
          {friends.status === 'ready' && (
            <p className="friends-page__count">
              {friends.totalResults} {friends.totalResults === 1 ? 'friend' : 'friends'}
            </p>
          )}
        </div>

        {isOwn && friends.status === 'ready' && friends.friends.length > 0 && (
          <Button to={FIND_FRIENDS} variant="secondary">
            <UserPlusIcon size={18} />
            Find friends
          </Button>
        )}
      </header>

      {friends.status === 'loading' && (
        <div className="friend-grid" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <FriendCardSkeleton key={i} />
          ))}
        </div>
      )}

      {friends.status === 'error' && (
        <div className="reviews__message" role="alert">
          <p>We couldn’t load the friends list.</p>
          <Button variant="secondary" onClick={friends.retry}>
            Try again
          </Button>
        </div>
      )}

      {friends.status === 'ready' && friends.friends.length === 0 && (
        isOwn ? (
          <div className="friends-page__empty">
            <p>You haven’t added any friends yet.</p>
            <p className="friends-page__hint">Search for people you know and send them a friend request.</p>
            <Button to={FIND_FRIENDS}>
              <UserPlusIcon size={18} />
              Find friends
            </Button>
          </div>
        ) : (
          <p className="reviews__message">@{username} hasn’t added any friends yet.</p>
        )
      )}

      {friends.status === 'ready' && friends.friends.length > 0 && (
        <>
          <ul className="friend-grid">
            {friends.friends.map((friend) => (
              <li key={friend.username}>
                <FriendCard friend={friend} />
              </li>
            ))}
          </ul>

          <p className="visually-hidden" role="status">
            {friends.friends.length} friends shown
          </p>

          <div className="reviews__footer">
            {friends.moreFailed && (
              <p className="reviews__error" role="alert">
                We couldn’t load more friends.
              </p>
            )}
            {friends.hasMore && (
              <Button variant="secondary" onClick={friends.loadMore} aria-disabled={friends.loadingMore}>
                {friends.loadingMore ? 'Loading…' : friends.moreFailed ? 'Try again' : 'Load more'}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default FriendsPage;