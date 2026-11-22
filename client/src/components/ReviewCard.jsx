import { useId, useState } from 'react';
import { Link } from 'react-router';
import { StarIcon, ThumbUpIcon } from './Icons.jsx';
import { formatFullDate, formatRelativeDate } from '../utils/format.js';
import { initials } from '../utils/user.js';

const LONG_TEXT = 600;

function ReviewCard({ review, own = false, onToggleHelpful }) {
  const textId = useId();
  const [revealed, setRevealed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const { author } = review;
  const name = `${author.firstName ?? ''} ${author.lastName ?? ''}`.trim() || author.username;
  const hidden = review.containsSpoilers && !own && !revealed;
  const long = (review.text?.length ?? 0) > LONG_TEXT;
  const edited = new Date(review.updatedAt) - new Date(review.createdAt) > 60 * 1000;

  return (
    <article className={`review-card ${own ? 'review-card--own' : ''}`.trim()}>
      <header className="review-card__header">
        <span className="review-card__avatar" aria-hidden="true">
          {initials(author)}
        </span>

        <div className="review-card__who">
          {own ? (
            <span className="review-card__name">{name}</span>
          ) : (
            <Link to={`/profile/${encodeURIComponent(author.username)}`} className="review-card__name">
              {name}
            </Link>
          )}
          <span className="review-card__meta">
            @{author.username} ·{' '}
            <time dateTime={review.createdAt} title={formatFullDate(review.createdAt)}>
              {formatRelativeDate(review.createdAt)}
            </time>
            {edited && ' · edited'}
          </span>
        </div>

        <span className="review-card__rating">
          <StarIcon size={14} />
          <span className="visually-hidden">Rated </span>
          {review.rating}
          <span className="review-card__rating-max">
            /10<span className="visually-hidden"> </span>
          </span>
        </span>
      </header>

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
            <p id={textId} className={`review-card__text ${long && !expanded ? 'review-card__text--clamped' : ''}`.trim()}>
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

      {!own && onToggleHelpful && (
        <footer className="review-card__footer">
          <button
            type="button"
            className="review-card__helpful"
            aria-pressed={review.votedHelpful}
            onClick={() => onToggleHelpful(review)}
          >
            <ThumbUpIcon size={16} />
            Helpful
            {review.helpfulCount > 0 && <span className="review-card__count">{review.helpfulCount}</span>}
          </button>
        </footer>
      )}
    </article>
  );
}

export default ReviewCard;