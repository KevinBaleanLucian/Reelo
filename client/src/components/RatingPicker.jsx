import { useRef } from 'react';
import { RATING_WORDS } from '../utils/reviews.js';
import './RatingPicker.css';

function RatingPicker({ value, onChange, labelledBy, describedBy, invalid }) {
  const groupRef = useRef(null);

  function select(next, focus) {
    onChange(next);
    if (focus) groupRef.current?.querySelector(`[data-value="${next}"]`)?.focus();
  }

  function handleKeyDown(event) {
    const current = value ?? 0;
    let next = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(10, current + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(1, current - 1);
    else if (event.key === 'Home') next = 1;
    else if (event.key === 'End') next = 10;

    if (next !== null) {
      event.preventDefault();
      select(next, true);
    }
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      className="rating-picker"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      onKeyDown={handleKeyDown}
    >
      {Array.from({ length: 10 }, (_, index) => {
        const number = index + 1;
        const checked = number === value;
        const tabbable = value ? checked : number === 1;

        return (
          <button
            key={number}
            type="button"
            role="radio"
            data-value={number}
            aria-checked={checked}
            aria-label={`${number}, ${RATING_WORDS[number]}`}
            tabIndex={tabbable ? 0 : -1}
            className={`rating-picker__option ${checked ? 'rating-picker__option--checked' : ''}`.trim()}
            onClick={() => select(number, false)}
          >
            {number}
          </button>
        );
      })}
    </div>
  );
}

export default RatingPicker;