import { useState } from 'react';
import { useWatchlistActions } from '../hooks/useWatchlist.js';
import { useTitleReviews } from '../hooks/useTitleReviews.js';

const box = {
  position: 'fixed',
  right: 8,
  bottom: 8,
  zIndex: 1000,
  display: 'grid',
  gap: 6,
  maxWidth: 320,
  padding: 12,
  borderRadius: 6,
  background: '#1f2222',
  border: '1px solid #747a76',
  fontSize: 12,
};

function ReviewsDebug({ title }) {
  const [sort, setSort] = useState('recent');
  const reviews = useTitleReviews(title.mediaType, title.tmdbId, sort);
  const { markFromServer } = useWatchlistActions();
  const [message, setMessage] = useState('');

  async function run(action) {
    setMessage('');
    try {
      await action();
      setMessage('OK');
    } catch (error) {
      setMessage(`Error ${error.response?.status ?? 'network'}`);
    }
  }

  const first = reviews.reviews[0];

  return (
    <div style={box}>
      <div>List: {reviews.status} · mine: {reviews.mineStatus} · sort: {sort}</div>
      <div>Stats: {reviews.stats ? `${reviews.stats.average ?? '-'} (${reviews.stats.count})` : '-'}</div>
      <div>My review: {reviews.myReview ? `${reviews.myReview.rating} · ${reviews.myReview.text ?? 'no text'}` : '-'}</div>
      <div>
        Others: {reviews.totalResults}
        {first && ` · first: ${first.author.username} (${first.helpfulCount} helpful, voted: ${String(first.votedHelpful)})`}
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              const data = await reviews.save({ rating: 8, text: 'Debug review.', containsSpoilers: false });
              markFromServer(title, data.watchlist.status);
            })
          }
        >
          save 8
        </button>
        <button type="button" onClick={() => run(reviews.remove)}>delete mine</button>
        {first && (
          <button type="button" onClick={() => run(() => reviews.vote(first.id, !first.votedHelpful))}>
            {first.votedHelpful ? 'unvote' : 'vote'} first
          </button>
        )}
        <button type="button" onClick={() => setSort(sort === 'recent' ? 'helpful' : 'recent')}>toggle sort</button>
        {reviews.hasMore && (
          <button type="button" onClick={reviews.loadMore}>load more</button>
        )}
        {reviews.status === 'error' && (
          <button type="button" onClick={reviews.retry}>retry</button>
        )}
      </div>

      {message && <div style={{ color: message === 'OK' ? '#d9ed81' : '#ff8a80' }}>{message}</div>}
    </div>
  );
}

export default ReviewsDebug;