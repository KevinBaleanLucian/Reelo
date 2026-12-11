import { useAuth } from './useAuth.js';
import { usePeopleSuggestions } from './usePeopleSuggestions.js';
import { useSearchSuggestions } from './useSearchSuggestions.js';

export function useSearchOptions(term) {
  const { status: authStatus } = useAuth();
  const signedIn = authStatus === 'authenticated';

  const titles = useSearchSuggestions(term, signedIn ? 4 : 6);
  const people = usePeopleSuggestions(term);

  const titleItems = titles.status === 'ready' ? titles.items : [];
  const personItems = people.status === 'ready' ? people.people : [];
  const hasResults = titleItems.length > 0 || personItems.length > 0;

  const options = [
    ...titleItems.map((item) => ({ type: 'title', item })),
    ...personItems.map((person) => ({ type: 'person', person })),
  ];
  if (hasResults || titles.status === 'error') options.push({ type: 'all' });
  if (personItems.length > 0) options.push({ type: 'people' });

  const waiting = titles.status === 'loading' || people.status === 'loading';

  let message = '';
  if (term.length === 1) message = 'Keep typing to see suggestions.';
  else if (titles.status === 'error') message = 'We couldn’t load suggestions.';
  else if (!hasResults && waiting) message = 'Searching…';
  else if (!hasResults && titles.status === 'ready') message = `No results for “${term}”.`;

  const count = titleItems.length + personItems.length;
  const announcement = message || (count > 0 ? `${count} suggestions available.` : '');

  return { options, message, announcement, signedIn };
}