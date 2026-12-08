import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SendIcon } from './Icons.jsx';

const MAX_LENGTH = 2000;
const WARN_LENGTH = 1800;
const MAX_HEIGHT = 140;

const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

export default function ChatComposer({ onSend, onTyping, name }) {
  const [text, setText] = useState('');
  const inputRef = useRef(null);

  const trimmed = text.trim();
  const tooLong = trimmed.length > MAX_LENGTH;
  const canSend = trimmed.length > 0 && !tooLong;

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  useEffect(() => {
    if (!isTouch()) inputRef.current?.focus({ preventScroll: true });
  }, []);

  function submit() {
    if (!canSend) return;
    onSend(trimmed);
    setText('');
    inputRef.current?.focus();
  }

  function handleChange(event) {
    setText(event.target.value);
    if (event.target.value.trim()) onTyping();
  }

  function handleKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (isTouch()) return;
    event.preventDefault();
    submit();
  }

  return (
    <form
      className="chat-composer"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor="chat-composer-input" className="visually-hidden">
        Message {name}
      </label>
      <textarea
        ref={inputRef}
        id="chat-composer-input"
        className="chat-composer__input"
        rows={1}
        value={text}
        placeholder="Message…"
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        aria-describedby={trimmed.length > WARN_LENGTH ? 'chat-composer-count' : undefined}
        aria-invalid={tooLong || undefined}
      />

      {trimmed.length > WARN_LENGTH && (
        <span
          id="chat-composer-count"
          className={`chat-composer__count${tooLong ? ' chat-composer__count--over' : ''}`}
          aria-live="polite"
        >
          {trimmed.length}/{MAX_LENGTH}
        </span>
      )}

      <button type="submit" className="chat-composer__send" disabled={!canSend} aria-label="Send message">
        <SendIcon />
      </button>
    </form>
  );
}