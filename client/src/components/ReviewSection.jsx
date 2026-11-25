import { useId } from 'react';
import Button from './Button.jsx';
import FilterTabs from './FilterTabs.jsx';
import { PencilIcon } from './Icons.jsx';
import ReviewCard from './ReviewCard.jsx';
import { useToast } from '../hooks/useToast.js';
import { ratingsLabel } from '../utils/reviews.js';
import './MovieCard.css';
import './ReviewsSection.css';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Most recent' },
  { value: 'helpful', label: 'Most helpful' },
];

function ReviewSkeleton() {
  return (
    <div className="review-card" aria-hidden="true">
      <div className="review-card__header">
        <span className="skeleton review-card__avatar" />
        <div className="review-card__who" style={{ flex: 1 }}>
          <span className="skeleton skeleton--line" style={{ width: '40%' }} />
          <span className="skeleton skeleton--line" style={{ width: '25%', marginTop: 6 }} />
        </div>
      </div>
      <span className="skeleton skeleton--line" style={{ width: '100%' }} />
      <span className="skeleton skeleton--line" style={{ width: '85%' }} />
    </div>
  );
}

function ReviewsSection({ title, reviews, sort, onSortChange, onWrite, onNeedLogin, authStatus }) {
  const headingId = useId();
  const { show } = useToast();

  const isMovie = title.mediaType === 'movie';
  const own = reviews.myReview;
  const otherRatings = Math.max(0, (reviews.stats?.count ?? 0) - (own ? 1 : 0));
  const canWrite = !own && reviews.mineStatus !== 'loading';

  function toggleHelpful(review) {
    if (authStatus !== 'authenticated') {
      onNeedLogin(review);
      return;
    }

    reviews.vote(review.id, !review.votedHelpful).catch(() => {
      show('We couldn’t save your vote. Please try again.', { tone: 'error' });
    });
  }

  return (
    <section id="reviews" className="reviews" aria-labelledby={headingId}>
      <div className="reviews__header">
        <div>
          <p className="eyebrow">After the credits roll</p>
          <h2 id={headingId} className="reviews__title">
            What people thought.
          </h2>
          {reviews.totalResults > 0 && (
            <p className="reviews__subtitle">
              {reviews.totalResults} written {reviews.totalResults === 1 ? 'review' : 'reviews'}
            </p>
          )}
        </div>

        {canWrite && (
          <Button variant="secondary" onClick={onWrite}>
            <PencilIcon size={18} />
            Write a review
          </Button>
        )}
      </div>

      {own && (
        <div className="reviews__mine">
          <div className="reviews__mine-head">
            <p className="reviews__mine-label">Your review</p>
            <button type="button" className="review-card__link" onClick={onWrite}>
              Edit<span className="visually-hidden"> your review</span>
            </button>
          </div>
          <ReviewCard review={own} own />
        </div>
      )}

      {reviews.status === 'ready' && reviews.totalResults > 1 && (
        <FilterTabs label="Sort reviews" options={SORT_OPTIONS} value={sort} onChange={onSortChange} />
      )}

      {reviews.status === 'loading' && (
        <div className="reviews__list" aria-busy="true">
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
          <p>
            {otherRatings > 0
              ? `${ratingsLabel(otherRatings)} so far, but no written reviews yet.`
              : own
                ? 'No one else has reviewed this yet.'
                : `No reviews yet. Be the first to share what you thought of this ${isMovie ? 'film' : 'series'}.`}
          </p>
          {canWrite && (
            <Button onClick={onWrite}>
              <PencilIcon size={18} />
              Write a review
            </Button>
          )}
        </div>
      )}

      {reviews.status === 'ready' && reviews.reviews.length > 0 && (
        <>
          <div className="reviews__list">
            {reviews.reviews.map((review) => (
              <ReviewCard key={review.id} review={review} onToggleHelpful={toggleHelpful} />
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

export default ReviewsSection;