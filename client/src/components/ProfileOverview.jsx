import { Link } from 'react-router';
import { formatGenreNames, formatYear } from '../utils/format.js';
import { posterUrl } from '../utils/images.js';
import { formatAverage } from '../utils/reviews.js';

function ProfileOverview({ profile, onEdit }) {
  const { stats, favoriteTitle, genres, isOwn } = profile;
  const showFavorite = favoriteTitle || isOwn;
  const showGenres = genres.length > 0 || isOwn;

  return (
    <>
      <section className="profile-stats" aria-label="Stats">
        <div className="profile-stat">
          <p className="profile-stat__label">Reviews</p>
          <p className="profile-stat__value">{stats.reviews}</p>
        </div>
        <div className="profile-stat">
          <p className="profile-stat__label">Average rating</p>
          {stats.averageRating === null ? (
            <p className="profile-stat__empty">No ratings yet</p>
          ) : (
            <p className="profile-stat__value profile-stat__value--accent">
              {formatAverage(stats.averageRating)}
              <span className="profile-stat__max"> / 10</span>
            </p>
          )}
        </div>
      </section>

      {(showFavorite || showGenres) && (
        <div className="profile-highlights">
          {showFavorite && (
            <section className="profile-card profile-favorite" aria-labelledby="profile-favorite-label">
              {favoriteTitle ? (
                <>
                  {posterUrl(favoriteTitle.posterPath, 'w185') ? (
                    <img
                      src={posterUrl(favoriteTitle.posterPath, 'w185')}
                      alt=""
                      className="profile-favorite__poster"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="profile-favorite__poster" aria-hidden="true" />
                  )}

                  <div className="profile-favorite__body">
                    <p id="profile-favorite-label" className="eyebrow">
                      All-time favorite
                    </p>
                    <Link
                      to={`/title/${favoriteTitle.mediaType}/${favoriteTitle.tmdbId}`}
                      className="profile-favorite__title"
                    >
                      {favoriteTitle.title}
                    </Link>
                    <p className="profile-favorite__meta">
                      {[formatYear(favoriteTitle.releaseDate), favoriteTitle.mediaType === 'tv' ? 'Series' : 'Movie']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {isOwn && (
                      <button type="button" className="review-card__link" onClick={() => onEdit('favorite')}>
                        Change film
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="profile-favorite__body">
                  <p id="profile-favorite-label" className="eyebrow">
                    All-time favorite
                  </p>
                  <p className="profile-card__empty">The one you could watch forever.</p>
                  <button type="button" className="review-card__link" onClick={() => onEdit('favorite')}>
                    Pick your all-time favorite
                  </button>
                </div>
              )}
            </section>
          )}

          {showGenres && (
            <section className="profile-card" aria-labelledby="profile-genres-label">
              <p id="profile-genres-label" className="eyebrow">
                Favorite genres
              </p>

              {genres.length > 0 ? (
                <>
                  <ul className="profile-genres">
                    {genres.map((genre) => (
                      <li key={genre.id} className="profile-genres__item">
                        {formatGenreNames([genre], 1)}
                      </li>
                    ))}
                  </ul>
                  {isOwn && (
                    <button type="button" className="review-card__link" onClick={() => onEdit('genres')}>
                      Edit genres
                    </button>
                  )}
                </>
              ) : (
                <>
                  <p className="profile-card__empty">Help us pick the right titles for you.</p>
                  <button type="button" className="review-card__link" onClick={() => onEdit('genres')}>
                    Choose the genres you love
                  </button>
                </>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}

export default ProfileOverview;