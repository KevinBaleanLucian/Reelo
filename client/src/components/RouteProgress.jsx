import { useSyncExternalStore } from 'react';
import { getPending, subscribe } from '../utils/routeLoading.js';
import './RouteProgress.css';

export default function RouteProgress() {
  const pending = useSyncExternalStore(subscribe, getPending, () => 0);
  if (pending === 0) return null;
  return <div className="route-progress" role="progressbar" aria-label="Loading page" />;
}