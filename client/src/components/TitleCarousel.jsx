import { useId } from "react";
import { Link } from "react-router";
import Button from "./Button.jsx";
import MovieCard from "./MovieCard.jsx";
import MovieCardSkeleton from "./MovieCardSkeleton.jsx";
import { ArrowRightIcon,ChevronLeftIcon,ChevronRightIcon } from "./Icons.jsx";
import { useCarousel } from "../hooks/useCarousel.js";
import { useRowColumns } from "../hooks/useRowColumns.js";
import './TitleRow.css';

function TitleCarousel({eyebrow,title,subtitle,linkTo,linkLabel,variant='poster',genreMap,filters,items,status,onRetry,resetKey=''}) {
    const headingId=useId();
    const {columns,pageSize,skeletons}=useRowColumns(variant);
    const {trackRef,canPrev,canNext,scrollPage}=useCarousel(pageSize, `${status}:${resetKey}`);

    return (
        <section className="title-row" aria-labelledby={headingId}>
            <div className="title-row__header">
                <div>
                    {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                    <h2 id={headingId} className="title-row__title">
                        {title}
                    </h2>
                    {subtitle && <p className="title-row__subtitle">{subtitle}</p>}
                </div>

                <div className="title-row__controls">
                    {linkTo && (
                        <Link to={linkTo} className="title-row__link">
                            {linkLabel}
                            <ArrowRightIcon size={16} />
                        </Link>
                    )}

                    <div className="title-row__arrows">
                        <button type="button" className="title-row__arrow" aria-label={`Previous titles in ${title}`} disabled={!canPrev} onClick={() => scrollPage(-1)} >
                            <ChevronLeftIcon size={18}/>
                        </button>

                        <button type="button" className="title-row__arrow" aria-label={`Next titles in ${title}`} disabled={!canNext} onClick={ () => scrollPage(1)} >
                            <ChevronRightIcon size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {filters}

            {status ==='error' ? (
                <div className="title-row__message" role="alert">
                    <p>We couldn't load these titles</p>
                    {onRetry && (
                        <Button variant="secondary" onClick={onRetry}>
                            Try again
                        </Button>
                    )}
                </div>
            ) : status ==='ready' && items.length ===0 ? (
                <p className="title-row__message">Nothing to show yet</p>
            ) : (
                <div className="title-row__track" ref={trackRef} style={{'--columns': columns}} aria-busy={status==='loading'}>
                    {status === 'loading'
                        ? Array.from({length:skeletons}, (_,i) => <MovieCardSkeleton key={i} variant={variant} />)
                        : items.map((item) => (
                            <MovieCard key={`${item.mediaType}-${item.tmdbId}`} item={item} genreMap={genreMap} variant={variant}/>
                        ))}
                </div>
            )}
        </section>
    );
}

export default TitleCarousel;