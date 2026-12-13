import { Link, NavLink, useLocation } from 'react-router';
import Button from './Button.jsx';
import { lazy,Suspense,useRef,useState } from 'react';
import { BookmarkIcon, MenuIcon } from './Icons.jsx';
import Logo from './Logo.jsx';
import MobileMenu from './MobileMenu.jsx';
import NavbarSearch from './NavbarSearch.jsx';
import UserMenu from './UserMenu.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthLinkState } from '../hooks/useAuthLinkState.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { useWatchlistLink } from '../hooks/useWatchlistLink.js';
import { TABLET_QUERY } from '../utils/breakpoints.js';
import { NAV_LINKS } from '../utils/navLinks.js';
import { useWatchlistSummary } from '../hooks/useWatchlist.js';
import NotificationBell from './NotificationBell.jsx';
import './MovieCard.css';
import './Navbar.css';

const FriendRequestsDrawer=lazy(() => import('./FriendRequestsDrawer.jsx'));

function Navbar() {
  const summary=useWatchlistSummary();
  const watchlistCount=summary?.total ?? 0;
  const { status } = useAuth();
  const authState = useAuthLinkState();
  const watchlistLink = useWatchlistLink();
  const location = useLocation();
  const compact = useMediaQuery(TABLET_QUERY);
  const menuButtonRef = useRef(null);
  const [openedAt, setOpenedAt] = useState(null);

  if (openedAt !== null && (openedAt !== location.key || !compact)) {
    setOpenedAt(null);
  }

  const menuOpen = openedAt !== null;

  const [requestsOpenedAt, setRequestsOpenedAt] = useState(null);

  if (requestsOpenedAt !== null && (requestsOpenedAt !== location.key || status !== 'authenticated')) {
    setRequestsOpenedAt(null);
  }

  function openRequests() {
    setOpenedAt(null);
    setRequestsOpenedAt(location.key);
  }
  const requestsOpen = requestsOpenedAt !== null;

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Logo />

        <nav className="navbar__links" aria-label="Main">
          {NAV_LINKS.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className="navbar__link">
              {label}
            </NavLink>
          ))}
        </nav>

        <NavbarSearch />

        <div className="navbar__actions">
          <Button {...watchlistLink} variant="secondary" className="navbar__watchlist">
            <BookmarkIcon size={18} />
            Watchlist
            {watchlistCount > 0 && (
              <span className="navbar__badge">{String(watchlistCount).padStart(2, '0')}</span>
            )}
          </Button>

          <span className="navbar__divider" aria-hidden="true" />

          {status === 'authenticated' && !compact && <NotificationBell onOpenRequests={openRequests} />}
          {status === 'authenticated' && <UserMenu />}

          {status === 'loading' && <span className="skeleton navbar__avatar-skeleton" aria-hidden="true" />}

          {status === 'anonymous' && (
            <>
              <Link to="/login" state={authState} className="navbar__login">
                Log In
              </Link>
              <Button to="/signup" state={authState}>
                Sign Up
              </Button>
            </>
          )}
        </div>

        <div className="navbar__end">
          {status === 'authenticated' && compact && <NotificationBell onOpenRequests={openRequests} />}

          <button
            ref={menuButtonRef}
            type="button"
            className="navbar__icon-btn navbar__menu-button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={(event) => {
              event.currentTarget.focus();
              setOpenedAt(location.key);
            }}
          >
            <MenuIcon size={22} />
          </button>
        </div>
      </div>

      {menuOpen && (
        <MobileMenu
          watchlistLink={watchlistLink}
          watchlistCount={watchlistCount}
          onClose={() => setOpenedAt(null)}
        />
      )}

      {requestsOpen && (
        <Suspense fallback={null}>
          <FriendRequestsDrawer onClose={() => setRequestsOpenedAt(null)} />
        </Suspense>
      )}
    </header>
  );
}

export default Navbar;