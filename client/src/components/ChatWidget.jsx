import { lazy, Suspense } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { useChat } from '../hooks/useChat.js';

const ChatWindow = lazy(() => import('./ChatWindow.jsx'));

export default function ChatWidget() {
  const { user } = useAuth();
  const { isOpen } = useChat();

  if (!user || !isOpen) return null;

  return (
    <Suspense fallback={null}>
      <ChatWindow />
    </Suspense>
  );
}