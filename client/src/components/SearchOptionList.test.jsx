import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SearchOptionList from './SearchOptionList.jsx';

const title = {
  type: 'title',
  item: { mediaType: 'movie', tmdbId: 550, title: 'Fight Club', posterPath: '/fight.jpg', releaseDate: '1999-10-15' },
};
const person = {
  type: 'person',
  person: { username: 'dianavoro2', firstName: 'Diana', lastName: 'Voroneanu', avatarUrl: null },
};

function renderList(options, active = -1) {
  const onChoose = vi.fn();
  render(
    <SearchOptionList
      listId="suggestions"
      optionId={(index) => `option-${index}`}
      options={options}
      active={active}
      term="di"
      onChoose={onChoose}
    />
  );
  return { onChoose, user: userEvent.setup() };
}

describe('SearchOptionList', () => {
  it('groups titles and people when both are present', () => {
    renderList([title, person, { type: 'all' }, { type: 'people' }]);

    expect(screen.getByText('Movies & series')).toBeInTheDocument();
    expect(screen.getByText('People')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('shows no group headings when there are only titles', () => {
    renderList([title, { type: 'all' }]);

    expect(screen.queryByText('Movies & series')).not.toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('marks the active option for screen readers', () => {
    renderList([title, person, { type: 'all' }], 1);

    const active = screen.getByRole('option', { selected: true });
    expect(active).toHaveAttribute('id', 'option-1');
    expect(active).toHaveTextContent('Diana Voroneanu');
    expect(active).toHaveTextContent('@dianavoro2');
  });

  it('chooses the option that was clicked', async () => {
    const { user, onChoose } = renderList([title, person, { type: 'all' }, { type: 'people' }]);

    await user.click(screen.getByText('Diana Voroneanu'));
    expect(onChoose).toHaveBeenCalledWith(person);

    await user.click(screen.getByText('See all people'));
    expect(onChoose).toHaveBeenLastCalledWith({ type: 'people' });
  });
});