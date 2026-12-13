import Button from './Button.jsx';
import { StarIcon } from './Icons.jsx';
import { backdropSrcSet,backdropUrl } from '../utils/images.js';
import { formatGenres,formatRating,formatYear } from '../utils/format.js';
import WatchlistButton from './WatchlistButton.jsx';
import './Hero.css';

function Hero({item,genreMap}){
    const image=backdropUrl(item.backdropPath);
    const rating=formatRating(item.tmdbRating);
    const year=formatYear(item.releaseDate);
    const genres=formatGenres(item.genreIds,genreMap);
    const isLong=item.title.length>24;

    return (
        <section className="hero" aria-labelledby="hero-title">
            {image && <img src={image} srcSet={backdropSrcSet(item.backdropPath)} sizes="100vw" alt="" className="hero__image" fetchPriority="high" decoding="async" />}
            <div className="hero__shade"/>

            <div className="container hero__content">
                <p className="eyebrow">Most popular right now</p>

                <h1 id="hero-title" className={`hero__title ${isLong ? 'hero__title--long' : ''}`.trim()}>
                    {item.title}
                </h1>

                <div className="hero__meta">
                    {rating && (
                        <span className="hero__rating">
                            <StarIcon size={16} />
                            {rating}
                        </span>
                    )}
                    {year && <span>{year}</span>}
                    {genres && <span>{genres}</span>}
                </div>

                {item.overview && <p className="hero__overview">{item.overview}</p>}

                <div className="hero__actions">
                    <Button to={`/title/${item.mediaType}/${item.tmdbId}`}>View details</Button>
                    <WatchlistButton item={item} variant="full" className="btn btn--secondary" />
                </div>
            </div>
        </section>    
        );
}

export default Hero;