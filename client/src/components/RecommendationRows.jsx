import { useEffect } from 'react';
import Button from './Button.jsx';
import TitleCarousel from './TitleCarousel.jsx';
import { useRecommendations } from '../hooks/useRecommendations.js';
import { useWatchlistActions } from '../hooks/useWatchlist.js';

function rowText(row) {
  if (row.kind === 'genres') {
    return {
      eyebrow: 'Picked for you',
      title: 'Made for your taste.',
      subtitle:
        row.genreSource === 'chosen' ? 'Based on the genres you love.' : 'Based on what you watch and rate.',
    };
  }

  const { seed } = row;
  const linkTo = `/title/${seed.mediaType}/${seed.tmdbId}`;

  if (seed.reason === 'favorite') {
    return {
      eyebrow: 'Your all-time favorite',
      title: `More like ${seed.title}.`,
      linkTo,
      linkLabel: 'View title',
    };
  }

  return {
    eyebrow: 'Because you loved',
    title: seed.title,
    linkTo,
    linkLabel: 'View title',
  };
}

function RecommendationRows({ genreMap }) {
  const recommendations = useRecommendations();
  const { seed } = useWatchlistActions();

  useEffect(() => {
    const items = recommendations.rows.flatMap((row) => row.items);
    if (items.length > 0) seed(items);
  }, [recommendations.rows, seed]);

  if (recommendations.status === 'idle') return null;

  if (recommendations.status === 'loading' || recommendations.status === 'error') {
    return (
      <TitleCarousel
        eyebrow="Picked for you"
        title="Made for your taste."
        items={[]}
        status={recommendations.status}
        onRetry={recommendations.retry}
        genreMap={genreMap}
      />
    );
  }

  if (recommendations.rows.length === 0) {
    const { signals } = recommendations;
    const newcomer = !signals?.hasGenres && !signals?.hasRatings && !signals?.hasFavorite;

    return (
      <section className="recommendation-prompt" aria-labelledby="recommendation-prompt-title">
        <p className="eyebrow">Picked for you</p>
        <h2 id="recommendation-prompt-title" className="recommendation-prompt__title">
          {newcomer ? 'Rate a few titles and we’ll pick some for you.' : 'You’ve seen all our picks for now.'}
        </h2>
        <p className="recommendation-prompt__text">
          {newcomer
            ? 'Every rating and every title you save helps us understand what you love.'
            : 'Rate more titles or save a few to your watchlist, and new picks will show up here.'}
        </p>
        <Button to="/movies" variant="secondary">
          Browse movies
        </Button>
      </section>
    );
  }

  return (
    <>
      {recommendations.rows.map((row) => (
        <TitleCarousel
          key={row.id}
          {...rowText(row)}
          items={row.items}
          status="ready"
          genreMap={genreMap}
          resetKey={row.id}
        />
      ))}
    </>
  );
}

export default RecommendationRows;