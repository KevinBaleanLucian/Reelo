import Breadcrumb from "./Breadcrumb.jsx";
import Button from "./Button.jsx";
import { PlayIcon,StarIcon } from "./Icons.jsx";
import { backdropSrcSet,backdropUrl } from "../utils/images.js";
import { formatGenreNames,formatRating,formatRuntime,formatSeasons,formatYear } from "../utils/format.js";
import WatchlistButton from "./WatchlistButton.jsx";
import { formatAverage,ratingsLabel } from "../utils/reviews.js";
import './TitleHero.css';

function TitleHero({title,tagline,certification,onWatchTrailer,reeloStats,myRating,onRate}) {
    const isMovie=title.mediaType==='movie';
    const image=backdropUrl(title.backdropPath);
    const rating=formatRating(title.tmdbRating);
    const length=isMovie ? formatRuntime(title.runtime) : formatSeasons(title.numberOfSeasons);
    const facts= [formatYear(title.releaseDate), formatGenreNames(title.genres), length].filter(Boolean);
    const isLong=title.title.length>24;

    const crumbs=[
        {label: 'Discover', to: '/'},
        {label: isMovie ? 'Movies' : 'Series', to: isMovie ? '/movies': '/series'},
        {label: title.title},
    ];

    return (
        <section className="title-hero" aria-labelledby="title-hero-heading">
            {image && <img src={image} srcSet={backdropSrcSet(title.backdropPath)} sizes="100vw" alt="" className="title-hero__image" fetchPriority="high" decoding="async" />}
            <div className="title-hero__shade"/>

            <div className="container title-hero__inner">
                <Breadcrumb items={crumbs} />
                <div className="title-hero__bottom">
                    <div className="title-hero_body">
                        <p className="eyebrow title-hero__eyebrow">{isMovie ? 'Movie' : 'Series'}</p>

                        <h1 id="title-hero-heading" className={`title-hero__title ${isLong ? 'title-hero__title--long' : ''}`.trim()}>
                            {title.title}
                        </h1>

                        {(facts.length > 0 || certification) && (
                            <div className="title-hero__meta">
                                <div className="title-hero__facts">
                                    {facts.map((fact) => (
                                        <span key={fact}>{fact}</span>
                                    ))}
                                </div>

                                {certification && (
                                    <span className="title-hero__cert">
                                        <span className="visually-hidden">Age rating</span>
                                        {certification}
                                    </span>
                                )}
                            </div>
                        )}

                        {title.overview && <p className="title-hero__overview">{title.overview}</p>}

                        {rating && (
                            <div className="title-hero__rating">
                                {reeloStats !==null && (
                                    <div className="title-hero__rating">
                                        <p className="title-hero__label">Reelo ratings</p>
                                        {reeloStats === undefined ? (
                                            <span className="skeleton skeleton--line title-hero__rating-skeleton" aria-hidden="true" />
                                        ) : reeloStats.count > 0 ? (
                                            <p className="title-hero__score">
                                                <StarIcon size={18} />
                                                {formatAverage(reeloStats.average)}
                                                <span className="title-hero__score-max">
                                                    / 10 · {ratingsLabel(reeloStats.count)}
                                                </span>
                                            </p>
                                        ) : (
                                            <p className="title-hero__empty">No ratings yet</p>
                                        )}
                                    </div>
                                )}

                                {rating && (
                                    <div className="title-hero__rating title-hero__rating--quiet">
                                        <p className="title-hero__label">TMDB</p>
                                        <p className="title-hero__score">
                                            {rating}
                                            <span className="title-hero__score-max">/ 10</span>
                                        </p>
                                    </div>
                                )}

                                <div className="title-hero__rating">
                                    <p className="title-hero__label">Your rating</p>
                                    {myRating === undefined ? (
                                        <span className="skeleton skeleton--line title-hero__rating-skeleton" aria-hidden="true" />
                                    ) : (
                                        <button type="button" className="title-hero__rate" onClick={onRate}>
                                            {myRating ? (
                                                <>
                                                    <span className="title-hero__my-score">{myRating}</span>
                                                    <span className="title-hero__rate-action">Edit</span>
                                                    <span className="visually-hidden"> your rating</span>
                                                </>
                                            ) : (
                                                <>
                                                    <StarIcon size={16} />
                                                    {isMovie ? 'Rate this film' : 'Rate this series'}
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>

                            </div>

                        )}

                        <div className="title-hero__actions">
                            <WatchlistButton
                                item={title}
                                variant="full"
                                className="btn btn--primary"
                                activeClassName="title-hero__watchlist--active"
                            />

                            {onWatchTrailer && (
                                <Button variant="secondary" onClick={onWatchTrailer}>
                                    <PlayIcon size={18} />
                                    Watch trailer
                                </Button>
                            )}
                        </div>
                    </div>

                    {tagline && <p className="title-hero__tagline">{tagline}</p>}
                </div>
            </div>
        </section>
    );
}

export default TitleHero;