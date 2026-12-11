import { Fragment } from 'react';
import { ArrowUpRightIcon } from './Icons.jsx';
import { formatYear } from '../utils/format.js';
import { posterUrl } from '../utils/images.js';
import { personInitials, personName } from '../utils/people.js';

function OptionContent({ option, term }) {
  if (option.type === 'all') {
    return (
      <>
        <span className="navbar-search__name">See all results for “{term}”</span>
        <ArrowUpRightIcon size={16} />
      </>
    );
  }

  if (option.type === 'people') {
    return (
      <>
        <span className="navbar-search__name">See all people</span>
        <ArrowUpRightIcon size={16} />
      </>
    );
  }

  if (option.type === 'person') {
    const { person } = option;
    return (
      <>
        {person.avatarUrl ? (
          <img src={person.avatarUrl} alt="" className="navbar-search__avatar" />
        ) : (
          <span className="navbar-search__avatar" aria-hidden="true">
            {personInitials(person)}
          </span>
        )}
        <span className="navbar-search__text">
          <span className="navbar-search__name">{personName(person)}</span>
          <span className="navbar-search__meta">@{person.username}</span>
        </span>
      </>
    );
  }

  const { item } = option;
  const poster = posterUrl(item.posterPath, 'w92');
  const meta = [formatYear(item.releaseDate), item.mediaType === 'tv' ? 'Series' : 'Movie']
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      {poster ? <img src={poster} alt="" className="navbar-search__thumb" /> : <span className="navbar-search__thumb" />}
      <span className="navbar-search__text">
        <span className="navbar-search__name">{item.title}</span>
        <span className="navbar-search__meta">{meta}</span>
      </span>
    </>
  );
}

function optionKey(option) {
  if (option.type === 'title') return `title-${option.item.mediaType}-${option.item.tmdbId}`;
  if (option.type === 'person') return `person-${option.person.username}`;
  return option.type;
}

export default function SearchOptionList({ listId, optionId, options, active, term, onChoose }) {
  const hasPeople = options.some((option) => option.type === 'person');

  return (
    <div
      id={listId}
      role="listbox"
      aria-label="Suggestions"
      className="navbar-search__list"
      onMouseDown={(event) => event.preventDefault()}
    >
      {options.map((option, index) => {
        const isActive = index === active;
        const isLink = option.type === 'all' || option.type === 'people';
        const startsGroup =
          hasPeople &&
          (option.type === 'title' || option.type === 'person') &&
          options[index - 1]?.type !== option.type;

        return (
          <Fragment key={optionKey(option)}>
            {startsGroup && (
              <div className="navbar-search__group" aria-hidden="true">
                {option.type === 'title' ? 'Movies & series' : 'People'}
              </div>
            )}
            <div
              id={optionId(index)}
              role="option"
              aria-selected={isActive}
              className={`navbar-search__option${isLink ? ' navbar-search__option--all' : ''}${
                isActive ? ' navbar-search__option--active' : ''
              }`}
              onClick={() => onChoose(option)}
            >
              <OptionContent option={option} term={term} />
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}