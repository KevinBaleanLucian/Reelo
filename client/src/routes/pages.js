import { lazyPage } from '../utils/lazyPage.js';

export const BrowsePage = lazyPage(() => import('../pages/BrowsePage.jsx'));
export const SearchPage = lazyPage(() => import('../pages/SearchPage.jsx'));
export const TitleDetailsPage = lazyPage(() => import('../pages/TitleDetailsPage.jsx'));
export const WatchlistPage = lazyPage(() => import('../pages/WatchlistPage.jsx'));
export const ProfilePage = lazyPage(() => import('../pages/ProfilePage.jsx'));
export const FriendsPage = lazyPage(() => import('../pages/FriendsPage.jsx'));
export const NotFoundPage = lazyPage(() => import('../pages/NotFoundPage.jsx'));
export const AuthDrawer = lazyPage(() => import('../components/AuthDrawer.jsx'));

const PREFETCH = [
  [/^\/title\//, TitleDetailsPage],
  [/^\/profile\/[^/]+\/friends\/?$/, FriendsPage],
  [/^\/profile\//, ProfilePage],
  [/^\/search/, SearchPage],
  [/^\/watchlist/, WatchlistPage],
  [/^\/(movies|series)\/?$/, BrowsePage],
  [/^\/(login|signup)\/?$/, AuthDrawer],
];

export function prefetchPath(pathname) {
  const match = PREFETCH.find(([pattern]) => pattern.test(pathname));
  match?.[1].preload();
}