import { useServerWaking } from '../hooks/useServerWaking.js';
import './ServerWakingNotice.css';

function ServerWakingNotice() {
  const waking = useServerWaking();

  return (
    <div className="server-notice" role="status" aria-live="polite">
      {waking && (
        <p className="server-notice__box">
          <span className="server-notice__dot" aria-hidden="true" />
          Waking up the server. After a quiet spell this can take up to a minute.
        </p>
      )}
    </div>
  );
}

export default ServerWakingNotice;