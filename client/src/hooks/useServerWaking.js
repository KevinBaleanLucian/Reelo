import { useSyncExternalStore } from 'react';
import { getWaking, subscribeWaking } from '../utils/serverStatus.js';

export function useServerWaking() {
  return useSyncExternalStore(subscribeWaking, getWaking);
}