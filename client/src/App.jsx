import { Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router';
import MainLayout from './components/MainLayout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import RouteProgress from './components/RouteProgress.jsx';
import HomePage from './pages/HomePage.jsx';
import {AuthDrawer,BrowsePage,FriendsPage,NotFoundPage,ProfilePage,SearchPage,TitleDetailsPage,WatchlistPage,prefetchPath,} from './routes/pages.js';

const AUTH_PATHS = ['/login', '/signup'];
const HOME = { pathname: '/', search: '', hash: '' };

function usePrefetchOnIntent() {
  useEffect(() => {
    if (navigator.connection?.saveData) return undefined;

    function handle(event) {
      const link = event.target.closest?.('a[href]');
      if (!link || link.target === '_blank') return;
      const url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin) prefetchPath(url.pathname);
    }

    document.addEventListener('pointerover', handle, { passive: true });
    document.addEventListener('focusin', handle);
    return () => {
      document.removeEventListener('pointerover', handle);
      document.removeEventListener('focusin', handle);
    };
  }, []);
}

function App() {
  const location = useLocation();
  const onAuthPage = AUTH_PATHS.includes(location.pathname);

  usePrefetchOnIntent();

  const stored = location.state?.background;
  const background = onAuthPage
    ? stored && !AUTH_PATHS.includes(stored.pathname)
      ? stored
      : HOME
    : location;

  return (
    <>
      <RouteProgress />

      <Suspense fallback={null}>
        <Routes location={background}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/movies" element={<BrowsePage key="movie" type="movie" />} />
            <Route path="/series" element={<BrowsePage key="tv" type="tv" />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/title/:type/:id" element={<TitleDetailsPage />} />
            <Route path="/profile/:username" element={<ProfilePage />} />
            <Route path="/profile/:username/friends" element={<FriendsPage />} />

            <Route element={<RequireAuth />}>
              <Route path="/watchlist" element={<WatchlistPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>

      {onAuthPage && (
        <Suspense fallback={null}>
          <AuthDrawer />
        </Suspense>
      )}
    </>
  );
}

export default App;