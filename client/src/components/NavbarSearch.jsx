import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SearchIcon, XIcon } from './Icons.jsx';
import SearchOptionList from './SearchOptionList.jsx';
import { useSearchOptions } from '../hooks/useSearchOptions.js';
import './NavbarSearch.css';

function NavbarSearch() {
  const navigate = useNavigate();
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (index) => `${uid}-option-${index}`;

  const inputRef = useRef(null);
  const openButtonRef = useRef(null);
  const restoreFocusRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);

  const term = query.trim();
  const { options, message, announcement, signedIn } = useSearchOptions(term);
  const label = signedIn ? 'Search movies, series and people' : 'Search movies and series';

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else if (restoreFocusRef.current) {
      restoreFocusRef.current = false;
      openButtonRef.current?.focus();
    }
  }, [open]);

  function close({ restoreFocus = false } = {}) {
    restoreFocusRef.current = restoreFocus;
    setOpen(false);
    setQuery('');
    setActive(-1);
  }

  function go(path) {
    close();
    navigate(path);
  }

  function goToSearch() {
    if (term) go(`/search?q=${encodeURIComponent(term)}`);
  }

  function choose(option) {
    if (option.type === 'title') go(`/title/${option.item.mediaType}/${option.item.tmdbId}`);
    else if (option.type === 'person') go(`/profile/${encodeURIComponent(option.person.username)}`);
    else if (option.type === 'people') go(`/search?q=${encodeURIComponent(term)}&tab=people`);
    else goToSearch();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const chosen = active >= 0 ? options[active] : undefined;
    if (chosen) choose(chosen);
    else goToSearch();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close({ restoreFocus: true });
      return;
    }

    if (options.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current <= 0 ? options.length - 1 : current - 1));
    }
  }

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) close();
  }

  function handleClear() {
    if (query) {
      setQuery('');
      setActive(-1);
      inputRef.current?.focus();
    } else {
      close({ restoreFocus: true });
    }
  }

  if (!open) {
    return (
      <div className="navbar-search">
        <button
          ref={openButtonRef}
          type="button"
          className="navbar__icon-btn"
          aria-label="Search"
          aria-expanded="false"
          onClick={() => setOpen(true)}
        >
          <SearchIcon />
        </button>
      </div>
    );
  }

  return (
    <div className="navbar-search">
      <form
        className="navbar-search__form"
        role="search"
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
      >
        <div
          className="navbar-search__field"
          onMouseDown={(event) => {
            if (event.target !== inputRef.current) event.preventDefault();
          }}
        >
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

          <button
            type="button"
            tabIndex={-1}
            className="navbar-search__clear"
            aria-label={query ? 'Clear search' : 'Close search'}
            onClick={handleClear}
          >
            <XIcon size={16} />
          </button>
        </div>

        {term.length > 0 && (
          <div className="navbar-search__panel">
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
    </div>
  );
}

export default NavbarSearch;