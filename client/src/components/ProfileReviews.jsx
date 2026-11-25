import { Link } from 'react-router';
import Button from './Button.jsx';
import { LockIcon } from './Icons.jsx';
import ProfileReviewCard from './ProfileReviewCard.jsx';
import { useUserReviews } from '../hooks/useUserReviews.js';
import { useWatchlistSummary } from '../hooks/useWatchlist.js';
import './ReviewsSection.css';

function ReviewSkeleton() {
  return (
    <div className="review-card profile-review" aria-hidden="true">
      <span className="skeleton profile-review__poster" />
      <div className="profile-review__body" style={{ flex: 1 }}>
        <span className="skeleton skeleton--line" style={{ width: '45%' }} />
        <span className="skeleton skeleton--line" style={{ width: '100%' }} />
        <span className="skeleton skeleton--line" style={{ width: '70%' }} />
      </div>
    </div>
  );
}

function ProfileReviews({ profile }) {
  const reviews = useUserReviews(profile.username);
  const summary = useWatchlistSummary();
  const own = profile.isOwn;
  const count = reviews.status === 'ready' ? reviews.totalResults : profile.stats.reviews;

  return (
    <section className="profile-reviews" aria-labelledby="profile-reviews-title">
      <div className="profile-reviews__bar">
        <h2 id="profile-reviews-title" className="profile-reviews__title">
          Reviews <span className="profile-reviews__count">· {count}</span>
        </h2>

        {own && (
          <Link to="/watchlist" className="profile-reviews__watchlist">
            <LockIcon size={16} />
            Your watchlist
            {typeof summary?.total === 'number' && <span>· {summary.total}</span>}
            <span className="visually-hidden"> (only you can see it)</span>
          </Link>
        )}
      </div>

      {reviews.status === 'loading' && (
        <div className="profile-reviews__list" aria-busy="true">
          <ReviewSkeleton />
          <ReviewSkeleton />
        </div>
      )}

      {reviews.status === 'error' && (
        <div className="reviews__message" role="alert">
          <p>We couldn’t load the reviews.</p>
          <Button variant="secondary" onClick={reviews.retry}>
            Try again
          </Button>
        </div>
      )}

      {reviews.status === 'ready' && reviews.reviews.length === 0 && (
        <div className="reviews__message">
          {own ? (
            <>
              <p>You haven’t rated anything yet. Find a film you love and tell everyone why.</p>
              <Button to="/movies">Browse movies</Button>
            </>
          ) : (
            <p>@{profile.username} hasn’t reviewed anything yet.</p>
          )}
        </div>
      )}

      {reviews.status === 'ready' && reviews.reviews.length > 0 && (
        <>
          <div className="profile-reviews__list">
            {reviews.reviews.map((review) => (
              <ProfileReviewCard key={review.id} review={review} own={own} />
            ))}
          </div>

          <p className="visually-hidden" role="status">
            {reviews.reviews.length} reviews shown
          </p>

          <div className="reviews__footer">
            {reviews.moreFailed && (
              <p className="reviews__error" role="alert">
                We couldn’t load more reviews.
              </p>
            )}
            {reviews.hasMore && (
              <Button variant="secondary" onClick={reviews.loadMore} aria-disabled={reviews.loadingMore}>
                {reviews.loadingMore ? 'Loading…' : reviews.moreFailed ? 'Try again' : 'Load more reviews'}
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default ProfileReviews;