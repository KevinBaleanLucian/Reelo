import { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SearchIcon, XIcon } from './Icons.jsx';
import SearchOptionList from './SearchOptionList.jsx';
import { useSearchOptions } from '../hooks/useSearchOptions.js';
import './NavbarSearch.css';

function MobileSearch() {
  const navigate = useNavigate();
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (index) => `${uid}-option-${index}`;
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);

  const term = query.trim();
  const { options, message, announcement, signedIn } = useSearchOptions(term);
  const label = signedIn ? 'Search movies, series and people' : 'Search movies and series';

  function goToSearch() {
    if (term) navigate(`/search?q=${encodeURIComponent(term)}`);
  }

  function choose(option) {
    if (option.type === 'title') navigate(`/title/${option.item.mediaType}/${option.item.tmdbId}`);
    else if (option.type === 'person') navigate(`/profile/${encodeURIComponent(option.person.username)}`);
    else if (option.type === 'people') navigate(`/search?q=${encodeURIComponent(term)}&tab=people`);
    else goToSearch();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const chosen = active >= 0 ? options[active] : undefined;
    if (chosen) choose(chosen);
    else goToSearch();
  }

  function handleKeyDown(event) {
    if (options.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current <= 0 ? options.length - 1 : current - 1));
    }
  }

  function handleClear() {
    setQuery('');
    setActive(-1);
    inputRef.current?.focus();
  }

  return (
    <form role="search" onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <div className="navbar-search__field">
        <SearchIcon size={18} />

        <input
          ref={inputRef}
          type="text"
          name="q"
          role="combobox"
          className="navbar-search__input"
          placeholder={label}
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={options.length > 0}
          aria-controls={options.length > 0 ? listId : undefined}
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          value={query}
          maxLength={100}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
          }}
        />

        {query && (
          <button type="button" className="navbar-search__clear" aria-label="Clear search" onClick={handleClear}>
            <XIcon size={16} />
          </button>
        )}
      </div>

      {term.length > 0 && (
        <div className="mobile-menu__results">
          {message && <p className="navbar-search__message">{message}</p>}

          {options.length > 0 && (
            <SearchOptionList
              listId={listId}
              optionId={optionId}
              options={options}
              active={active}
              term={term}
              onChoose={choose}
            />
          )}
        </div>
      )}

      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </form>
  );
}

export default MobileSearch;