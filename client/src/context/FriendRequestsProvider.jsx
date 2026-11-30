import { useEffect, useState } from 'react';
import { FriendRequestsContext } from './FriendRequestsContext.js';
import { useAuth } from '../hooks/useAuth.js';
import { createFriendRequestsStore } from '../store/friendRequestsStore.js';

export function FriendRequestsProvider({ children }) {
  const { status, user } = useAuth();
  const [store] = useState(createFriendRequestsStore);
  const userId = status === 'authenticated' ? user?.id : null;

  useEffect(() => {
    if (userId == null) {
      store.reset();
      return undefined;
    }

    store.enable();
    return () => store.reset();
  }, [store, userId]);

  return <FriendRequestsContext.Provider value={store}>{children}</FriendRequestsContext.Provider>;
}