import { Link } from 'react-router';
import Button from './Button.jsx';
import FriendButton from './FriendButton.jsx';
import { usePeopleSearch } from '../hooks/usePeopleSearch.js';
import { personInitials, personName } from '../utils/people.js';
import './PeopleResults.css';

export default function PeopleResults({ term }) {
  const { status, results, totalResults, hasMore, moreStatus, loadMore, retry, updatePerson } =
    usePeopleSearch(term);

  if (status === 'loading') {
    return (
      <p className="search-page__prompt" role="status">
        Searching for people…
      </p>
    );
  }

  if (status === 'error') {
    return (
      <div className="people-results__state" role="alert">
        <p>We couldn’t search for people.</p>
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <p className="search-page__prompt">
        No people found for “{term}”. Try a username or a full name.
      </p>
    );
  }

  return (
    <section className="people-results" aria-label="People">
      <p className="people-results__count">
        {totalResults} {totalResults === 1 ? 'person' : 'people'}
      </p>

      <ul className="people-results__list">
        {results.map((person) => {
          const profile = { ...person, isOwn: false, stats: { friends: 0 } };

          return (
            <li key={person.username} className="person-row">
              <Link to={`/profile/${encodeURIComponent(person.username)}`} className="person-row__identity">
                {person.avatarUrl ? (
                  <img src={person.avatarUrl} alt="" className="person-row__avatar" />
                ) : (
                  <span className="person-row__avatar" aria-hidden="true">
                    {personInitials(person)}
                  </span>
                )}
                <span className="person-row__names">
                  <span className="person-row__name">{personName(person)}</span>
                  <span className="person-row__username">@{person.username}</span>
                </span>
              </Link>

              <div className="person-row__action">
                <FriendButton
                  profile={profile}
                  onChange={(update) => updatePerson(person.username, update(profile).friendship)}
                  onRefresh={() => {}}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <div className="people-results__more">
          <Button
            variant="secondary"
            aria-disabled={moreStatus === 'loading'}
            onClick={() => moreStatus !== 'loading' && loadMore()}
          >
            {moreStatus === 'loading' ? 'Loading…' : moreStatus === 'error' ? 'Couldn’t load. Try again' : 'Load more'}
          </Button>
        </div>
      )}
    </section>
  );
}