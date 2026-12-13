import { lazy,Suspense,useEffect,useRef } from 'react';
import { useNotifications } from '../hooks/useNotifications.js';
import { BellIcon } from './Icons.jsx';
import './NotificationBell.css';

const NotificationPanel=lazy(() => import('./NotificationPanel.jsx'));

function focusBell() {
  requestAnimationFrame(() => document.getElementById('notification-bell')?.focus());
}

export default function NotificationBell({ onOpenRequests }) {
  const { unread, pulse, isOpen, toggle, close } = useNotifications();
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) close();
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        close();
        focusBell();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);

  const label = unread > 0 ? `Notifications, ${unread} new` : 'Notifications';

  return (
    <div ref={containerRef} className="notification-bell">
      <button
        id="notification-bell"
        type="button"
        className={`notification-bell__button${isOpen ? ' notification-bell__button--open' : ''}`}
        onPointerEnter={() => import('./NotificationPanel.jsx')}
        onFocus={() => import('./NotificationPanel.jsx')}
        onClick={(event) => {
          event.currentTarget.focus();
          toggle();
        }}
        aria-label={label}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <span key={pulse} className={`notification-bell__icon${pulse > 0 ? ' notification-bell__icon--ring' : ''}`}>
          <BellIcon size={22} />
        </span>
        {unread > 0 && (
          <span className="notification-bell__badge" aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {isOpen && (
        <Suspense fallback={null}>
          <NotificationPanel
            onClose={() => {
              close();
              focusBell();
            }}
            onOpenRequests={() => {
              close();
              onOpenRequests();
            }}
          />
        </Suspense>
      )}
    </div>
  );
}