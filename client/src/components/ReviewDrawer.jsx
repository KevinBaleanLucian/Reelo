import { useEffect, useId, useRef, useState } from 'react';
import Button from './Button.jsx';
import Checkbox from './Checkbox.jsx';
import { ArrowRightIcon, XIcon } from './Icons.jsx';
import RatingPicker from './RatingPicker.jsx';
import { useToast } from '../hooks/useToast.js';
import { useWatchlistActions, useWatchlistStatus } from '../hooks/useWatchlist.js';
import { formatYear } from '../utils/format.js';
import { posterUrl } from '../utils/images.js';
import { RATING_WORDS, REVIEW_MAX_LENGTH } from '../utils/reviews.js';
import { lockScroll } from '../utils/scrollLock.js';
import './AuthDrawer.css';
import './ReviewDrawer.css';

const CLOSE_MS = 200;

function savedMessage(updated, previousStatus) {
  const base = updated ? 'Review updated.' : 'Review saved.';
  if (previousStatus === null) return `${base} Added to your Watched list.`;
  if (previousStatus !== 'watched') return `${base} Moved to Watched.`;
  return base;
}

function ReviewDrawer({ title, review, onSave, onDelete, onClose }) {
  const uid = useId();
  const headingId = `${uid}-heading`;
  const ratingLabelId = `${uid}-rating-label`;
  const ratingErrorId = `${uid}-rating-error`;
  const textId = `${uid}-text`;
  const countId = `${uid}-count`;
  const textErrorId = `${uid}-text-error`;

  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const timerRef = useRef(null);

  const { show } = useToast();
  const { markFromServer } = useWatchlistActions();
  const watchStatus = useWatchlistStatus(title);

  const [closing, setClosing] = useState(false);
  const [rating, setRating] = useState(review?.rating ?? null);
  const [text, setText] = useState(review?.text ?? '');
  const [spoilers, setSpoilers] = useState(review?.containsSpoilers ?? false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isMovie = title.mediaType === 'movie';
  const hasText = text.trim().length > 0;
  const poster = posterUrl(title.posterPath, 'w92');
  const meta = [formatYear(title.releaseDate), isMovie ? 'Movie' : 'Series'].filter(Boolean).join(' · ');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    const unlock = lockScroll();

    panelRef.current?.querySelector('[role="radio"][tabindex="0"]')?.focus();

    return () => {
      clearTimeout(timerRef.current);
      unlock();
      if (dialog.open) dialog.close();
    };
  }, []);

  function finish() {
    setClosing(true);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timerRef.current = setTimeout(onClose, reduceMotion ? 0 : CLOSE_MS);
  }

  function requestClose() {
    if (closing || busy) return;
    finish();
  }

  function focusFirstError(found) {
    const target = found.rating
      ? panelRef.current?.querySelector('[role="radio"][tabindex="0"]')
      : found.text
        ? document.getElementById(textId)
        : null;
    target?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;

    const trimmed = text.trim();
    const found = {};
    if (!rating) found.rating = 'Choose a rating from 1 to 10';
    if (trimmed.length > REVIEW_MAX_LENGTH) found.text = `Keep your review under ${REVIEW_MAX_LENGTH} characters`;

    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) {
      focusFirstError(found);
      return;
    }

    setBusy('save');

    try {
      const data = await onSave({
        rating,
        text: trimmed || null,
        containsSpoilers: trimmed ? spoilers : false,
      });

      markFromServer(title, data.watchlist.status);
      show(savedMessage(Boolean(review), data.watchlist.previousStatus));
      finish();
    } catch (error) {
      setBusy(null);

      const status = error.response?.status;
      const serverErrors = error.response?.data?.errors;

      if (status === 400 && serverErrors) {
        const fromServer = { rating: serverErrors.rating, text: serverErrors.text };
        setErrors(fromServer);
        focusFirstError(fromServer);
      } else if (status === 404) {
        setFormError('This title is no longer available.');
      } else if (status === 401) {
        setFormError('Your session has expired. Log in again to save your review.');
      } else {
        setFormError('We couldn’t save your review. Please try again.');
      }
    }
  }

  async function handleDelete() {
    if (busy) return;
    setBusy('delete');
    setFormError('');

    try {
      await onDelete();
      show('Review deleted.');
      finish();
    } catch {
      setBusy(null);
      setFormError('We couldn’t delete your review. Please try again.');
    }
  }

  const ratingDescribedBy = errors.rating ? ratingErrorId : undefined;
  const textDescribedBy = [countId, errors.text ? textErrorId : null].filter(Boolean).join(' ');

  return (
    <dialog
      ref={dialogRef}
      className={`auth-drawer review-drawer ${closing ? 'auth-drawer--closing' : ''}`.trim()}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <button
        type="button"
        className="auth-drawer__backdrop"
        tabIndex={-1}
        aria-hidden="true"
        onClick={requestClose}
      />

      <div ref={panelRef} className="auth-drawer__panel">
        <header className="auth-drawer__header">
          <h2 id={headingId} className="eyebrow review-drawer__heading">
            {review ? 'Edit your review' : 'Your review'}
          </h2>

          <button type="button" className="auth-drawer__close" aria-label="Close" onClick={requestClose}>
            <XIcon size={20} />
          </button>
        </header>

        <form className="auth-drawer__body review-form" onSubmit={handleSubmit} noValidate>
          <div className="review-form__title">
            {poster ? (
              <img src={poster} alt="" className="review-form__poster" />
            ) : (
              <span className="review-form__poster" aria-hidden="true" />
            )}
            <div>
              <p className="review-form__name">{title.title}</p>
              {meta && <p className="review-form__meta">{meta}</p>}
            </div>
          </div>

          <div className="review-form__field">
            <div className="review-form__row">
              <span id={ratingLabelId} className="review-form__label">
                Your rating
              </span>
              <span className="review-form__word" aria-hidden="true">
                {rating ? `${rating} · ${RATING_WORDS[rating]}` : ''}
              </span>
            </div>

            <RatingPicker
              value={rating}
              onChange={(value) => {
                setRating(value);
                setErrors((current) => ({ ...current, rating: undefined }));
                setFormError('');
              }}
              labelledBy={ratingLabelId}
              describedBy={ratingDescribedBy}
              invalid={Boolean(errors.rating)}
            />

            {errors.rating && (
              <p id={ratingErrorId} className="review-form__error" role="alert">
                {errors.rating}
              </p>
            )}
          </div>

          <div className="review-form__field">
            <div className="review-form__row">
              <label htmlFor={textId} className="review-form__label">
                Your thoughts <span className="review-form__optional">· optional</span>
              </label>
              <span id={countId} className="review-form__count">
                {text.length} / {REVIEW_MAX_LENGTH}
              </span>
            </div>

            <textarea
              id={textId}
              className={`review-form__textarea ${errors.text ? 'review-form__textarea--error' : ''}`.trim()}
              placeholder="What stayed with you after the credits rolled?"
              maxLength={REVIEW_MAX_LENGTH}
              rows={6}
              value={text}
              aria-invalid={errors.text ? 'true' : undefined}
              aria-describedby={textDescribedBy}
              onChange={(event) => {
                setText(event.target.value);
                setErrors((current) => ({ ...current, text: undefined }));
                setFormError('');
              }}
            />

            {errors.text && (
              <p id={textErrorId} className="review-form__error" role="alert">
                {errors.text}
              </p>
            )}
          </div>

          <div className="review-form__field">
            <Checkbox
              label="Contains spoilers"
              checked={hasText && spoilers}
              disabled={!hasText}
              onChange={(event) => setSpoilers(event.target.checked)}
            />
            {!hasText && (
              <p className="review-form__hint">Add some text to mark it as containing spoilers.</p>
            )}
          </div>

          {watchStatus !== 'watched' && (
            <p className="review-form__note">
              Saving marks {title.title} as Watched in your watchlist.
            </p>
          )}

          {formError && (
            <p className="auth-form__error" role="alert">
              {formError}
            </p>
          )}

          {confirmDelete ? (
            <div className="review-form__confirm" role="alertdialog" aria-labelledby={`${uid}-confirm`}>
              <p id={`${uid}-confirm`}>
                Delete your review? Your rating is removed too, and {title.title} stays in your watchlist.
              </p>
              <div className="review-form__actions">
                <Button
                  className="review-form__danger"
                  aria-disabled={busy === 'delete'}
                  onClick={handleDelete}
                >
                  {busy === 'delete' ? 'Deleting…' : 'Delete'}
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="review-form__actions">
                <Button type="submit" className="review-form__submit" aria-disabled={busy === 'save'}>
                  {busy === 'save' ? 'Saving…' : review ? 'Update review' : 'Save review'}
                  <ArrowRightIcon size={18} />
                </Button>
                <Button variant="secondary" onClick={requestClose}>
                  Cancel
                </Button>
              </div>

              {review && (
                <button
                  type="button"
                  className="review-form__delete"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete review
                </button>
              )}
            </>
          )}
        </form>
      </div>
    </dialog>
  );
}

export default ReviewDrawer;