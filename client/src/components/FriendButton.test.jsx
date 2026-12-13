import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FriendButton from './FriendButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { acceptFriendRequest, removeFriend, sendFriendRequest } from '../services/friendApi.js';

const mocks = vi.hoisted(() => ({
  show: vi.fn(),
  openChat: vi.fn(),
  refresh: vi.fn(),
  removeIncoming: vi.fn(),
}));

vi.mock('../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));
vi.mock('../hooks/useAuthLinkState.js', () => ({ useAuthLinkState: () => ({}) }));
vi.mock('../hooks/useFriendRequests.js', () => ({
  useFriendRequests: () => ({ refresh: mocks.refresh, removeIncoming: mocks.removeIncoming }),
}));
vi.mock('../hooks/useToast.js', () => ({ useToast: () => ({ show: mocks.show }) }));
vi.mock('../hooks/useChat.js', () => ({ useChat: () => ({ openChat: mocks.openChat }) }));
vi.mock('../services/friendApi.js', () => ({
  sendFriendRequest: vi.fn(),
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  removeFriend: vi.fn(),
}));

const diana = { username: 'diana', firstName: 'Diana', isOwn: false, stats: { friends: 3 } };

function renderButton(profile, { status = 'authenticated' } = {}) {
  vi.mocked(useAuth).mockReturnValue({ status });
  const onChange = vi.fn();

  render(
    <MemoryRouter initialEntries={['/profile/diana']}>
      <Routes>
        <Route
          path="/profile/:username"
          element={<FriendButton profile={{ ...diana, ...profile }} onChange={onChange} onRefresh={() => {}} />}
        />
        <Route path="/login" element={<p>Log in page</p>} />
      </Routes>
    </MemoryRouter>
  );

  return { onChange, user: userEvent.setup() };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('FriendButton', () => {
  it('shows nothing on your own profile', () => {
    renderButton({ isOwn: true, friendship: null });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sends visitors to log in', async () => {
    const { user } = renderButton({ friendship: null }, { status: 'anonymous' });

    await user.click(screen.getByRole('button', { name: 'Add friend' }));

    expect(screen.getByText('Log in page')).toBeInTheDocument();
  });

  it('sends a friend request', async () => {
    vi.mocked(sendFriendRequest).mockResolvedValue('outgoing');
    const { user, onChange } = renderButton({ friendship: 'none' });

    await user.click(screen.getByRole('button', { name: 'Add friend' }));

    await waitFor(() => expect(mocks.show).toHaveBeenCalledWith('Friend request sent.'));
    expect(sendFriendRequest).toHaveBeenCalledWith('diana');

    const update = onChange.mock.calls[0][0];
    expect(update(diana)).toEqual({ friendship: 'outgoing', stats: { friends: 3 } });
  });

  it('becomes friends at once when they had already asked you', async () => {
    vi.mocked(sendFriendRequest).mockResolvedValue('friends');
    const { user, onChange } = renderButton({ friendship: 'none' });

    await user.click(screen.getByRole('button', { name: 'Add friend' }));

    await waitFor(() => expect(mocks.show).toHaveBeenCalledWith('You and Diana are now friends.'));
    expect(onChange.mock.calls[0][0](diana).stats.friends).toBe(4);
  });

  it('explains when you have to wait before asking again', async () => {
    vi.mocked(sendFriendRequest).mockRejectedValue({
      response: { status: 429, data: { message: 'You can send a new request in 7 days.' } },
    });
    const { user, onChange } = renderButton({ friendship: 'none' });

    await user.click(screen.getByRole('button', { name: 'Add friend' }));

    await waitFor(() =>
      expect(mocks.show).toHaveBeenCalledWith('You can send a new request in 7 days.', { tone: 'error' })
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accepts an incoming request', async () => {
    vi.mocked(acceptFriendRequest).mockResolvedValue('friends');
    const { user } = renderButton({ friendship: 'incoming' });

    expect(screen.getByText('Diana sent you a friend request')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept' }));

    await waitFor(() => expect(mocks.removeIncoming).toHaveBeenCalledWith('diana'));
    expect(acceptFriendRequest).toHaveBeenCalledWith('diana');
  });

  it('asks before removing a friend', async () => {
    const { user } = renderButton({ friendship: 'friends' });

    await user.click(screen.getByRole('button', { name: 'Friends' }));
    expect(screen.getByText('Remove Diana from your friends?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Keep' }));
    expect(screen.queryByText('Remove Diana from your friends?')).not.toBeInTheDocument();
    expect(removeFriend).not.toHaveBeenCalled();
  });

  it('opens the chat from Message', async () => {
    const { user } = renderButton({ friendship: 'friends' });

    await user.click(screen.getByRole('button', { name: 'Message' }));

    expect(mocks.openChat).toHaveBeenCalledWith('diana');
  });
});