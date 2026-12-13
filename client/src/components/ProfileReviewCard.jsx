import { useId, useState } from 'react';
import { Link } from 'react-router';
import { StarIcon } from './Icons.jsx';
import { formatFullDate, formatRelativeDate, formatYear } from '../utils/format.js';
import { posterUrl } from '../utils/images.js';

const LONG_TEXT = 600;

function ProfileReviewCard({ review, own }) {
  const textId = useId();
  const [revealed, setRevealed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const { title } = review;
  const link = `/title/${title.mediaType}/${title.tmdbId}`;
  const poster = posterUrl(title.posterPath, 'w92');
  const meta = [formatYear(title.releaseDate), title.mediaType === 'tv' ? 'Series' : null].filter(Boolean).join(' · ');

  const hidden = review.containsSpoilers && !own && !revealed;
  const long = (review.text?.length ?? 0) > LONG_TEXT;
  const edited = new Date(review.updatedAt) - new Date(review.createdAt) > 60 * 1000;

  const footer = [
    formatRelativeDate(review.createdAt),
    edited ? 'edited' : null,
    review.helpfulCount > 0
      ? `${review.helpfulCount} found this helpful`
      : null,
  ].filter(Boolean);

  return (
    <article className="review-card profile-review">
      <Link to={link} className="profile-review__poster-link" tabIndex={-1} aria-hidden="true">
        {poster ? (
          <img src={poster} alt="" loading="lazy" className="profile-review__poster" decoding="async" />
        ) : (
          <span className="profile-review__poster" />
        )}
      </Link>

      <div className="profile-review__body">
        <div className="profile-review__head">
          <h3 className="profile-review__title">
            <Link to={link}>{title.title}</Link>
            {meta && <span className="profile-review__meta"> · {meta}</span>}
          </h3>

          <span className="review-card__rating">
            <StarIcon size={14} />
            <span className="visually-hidden">Rated </span>
            {review.rating}
            <span className="review-card__rating-max">/10</span>
          </span>
        </div>

        {!review.text && <p className="profile-review__rated">Rated without a review.</p>}

        {review.text &&
          (hidden ? (
            <div className="review-card__spoiler">
              <p>This review contains spoilers.</p>
              <button type="button" className="review-card__link" onClick={() => setRevealed(true)}>
                Show review
              </button>
            </div>
          ) : (
            <>
              {review.containsSpoilers && <p className="review-card__flag">Contains spoilers</p>}
              <p
                id={textId}
                className={`review-card__text ${long && !expanded ? 'review-card__text--clamped' : ''}`.trim()}
              >
                {review.text}
              </p>
              {long && (
                <button
                  type="button"
                  className="review-card__link"
                  aria-expanded={expanded}
                  aria-controls={textId}
                  onClick={() => setExpanded((current) => !current)}
                >
                  {expanded ? 'Show less' : 'Read more'}
                </button>
              )}
            </>
          ))}

        <p className="profile-review__footer">
          {footer.map((part, index) =>
            index === 0 ? (
              <time key="date" dateTime={review.createdAt} title={formatFullDate(review.createdAt)}>
                {part}
              </time>
            ) : (
              <span key={part}>{part}</span>
            )
          )}
        </p>
      </div>
    </article>
  );
}

export default ProfileReviewCard;