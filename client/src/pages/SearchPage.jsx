import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import Button from '../components/Button.jsx';
import PeopleResults from '../components/PeopleResults.jsx';
import TitleGrid from '../components/TitleGrid.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthLinkState } from '../hooks/useAuthLinkState.js';
import { useGenreMap } from '../hooks/useGenreMap.js';
import { usePagedTitles } from '../hooks/usePagedTitles.js';
import { searchTitles } from '../services/titleApi.js';
import './SearchPage.css';

function SearchResults({ term }) {
  const genreMap = useGenreMap();
  const list = usePagedTitles(`search:${term}`, (page) => searchTitles(term, page));

  return (
    <TitleGrid
      items={list.items}
      status={list.status}
      genreMap={genreMap}
      hasMore={list.hasMore}
      loadingMore={list.loadingMore}
      moreFailed={list.moreFailed}
      onLoadMore={list.loadMore}
      onRetry={list.retry}
      emptyMessage={`No results for "${term}". Check the spelling or try a different title`}
    />
  );
}

function SearchTabs({ term, tab }) {
  const base = `/search?q=${encodeURIComponent(term)}`;

  return (
    <nav className="search-tabs" aria-label="Search results">
      <Link to={base} replace className="search-tabs__tab" aria-current={tab === 'titles' ? 'page' : undefined}>
        Titles
      </Link>
      <Link
        to={`${base}&tab=people`}
        replace
        className="search-tabs__tab"
        aria-current={tab === 'people' ? 'page' : undefined}
      >
        People
      </Link>
    </nav>
  );
}

function FindPeopleForm() {
  const [, setSearchParams] = useSearchParams();
  const [value, setValue] = useState('');
  const trimmed = value.trim();

  return (
    <form
      className="find-people"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed.length >= 2) setSearchParams({ q: trimmed, tab: 'people' });
      }}
    >
      <label htmlFor="find-people-input" className="find-people__label">
        Search by name or username
      </label>
      <div className="find-people__row">
        <input
          id="find-people-input"
          type="text"
          className="find-people__input"
          placeholder="Name or username"
          value={value}
          maxLength={50}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" aria-disabled={trimmed.length < 2}>
          Search
        </Button>
      </div>
    </form>
  );
}

function SearchPage() {
  const [searchParams] = useSearchParams();
  const { status } = useAuth();
  const authState = useAuthLinkState();

  const signedIn = status === 'authenticated';
  const term = (searchParams.get('q') ?? '').trim().slice(0, 100);
  const tab = searchParams.get('tab') === 'people' ? 'people' : 'titles';

  let title = 'Search Reelo';
  if (term) title = `Results for "${term}"`;
  else if (tab === 'people') title = 'Find friends';

  let content;
  if (tab === 'people') {
    if (status === 'loading') content = null;
    else if (!signedIn) {
      content = (
        <p className="search-page__prompt">
          <Link to="/login" state={authState} className="search-page__link">
            Log in
          </Link>{' '}
          to search for people.
        </p>
      );
    } else if (!term) content = <FindPeopleForm />;
    else if (term.length < 2) content = <p className="search-page__prompt">Type at least 2 characters to search for people.</p>;
    else content = <PeopleResults key={term} term={term} />;
  } else if (term) {
    content = <SearchResults key={term} term={term} />;
  } else {
    content = (
      <p className="search-page__prompt">
        {signedIn
          ? 'Use the search bar at the top to find movies, series and people'
          : 'Use the search bar at the top to find movies and series'}
      </p>
    );
  }

  return (
    <div className="container search-page">
      <header className="search-page__header">
        <p className="eyebrow">Search</p>
        <h1 className="search-page__title">{title}</h1>
      </header>

      {term && signedIn && <SearchTabs term={term} tab={tab} />}

      {content}
    </div>
  );
}

export default SearchPage;