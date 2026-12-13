import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import RequireAuth from './RequireAuth.jsx';
import { useAuth } from '../hooks/useAuth.js';

vi.mock('../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));

function renderAt(status) {
  vi.mocked(useAuth).mockReturnValue({
    status,
    user: status === 'authenticated' ? { username: 'kevlarthebig' } : null,
  });

  render(
    <MemoryRouter initialEntries={['/watchlist']}>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route path="/watchlist" element={<p>Your watchlist</p>} />
        </Route>
        <Route path="/login" element={<p>Log in page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('RequireAuth', () => {
  it('sends visitors to the login page', () => {
    renderAt('anonymous');

    expect(screen.getByText('Log in page')).toBeInTheDocument();
    expect(screen.queryByText('Your watchlist')).not.toBeInTheDocument();
  });

  it('shows the page to signed-in users', () => {
    renderAt('authenticated');

    expect(screen.getByText('Your watchlist')).toBeInTheDocument();
  });
});