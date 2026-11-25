import { useEffect, useId, useRef, useState } from 'react';
import Button from './Button.jsx';
import FavoriteTitlePicker from './FavoriteTitlePicker.jsx';
import GenrePicker from './GenrePicker.jsx';
import { ArrowRightIcon, XIcon } from './Icons.jsx';
import Input from './Input.jsx';
import Select from './Select.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { updateMyProfile } from '../services/userApi.js';
import { countryOptions } from '../utils/countries.js';
import { lockScroll } from '../utils/scrollLock.js';
import './AuthDrawer.css';
import './ReviewDrawer.css';
import '../pages/AuthForm.css';
import './ProfileDrawer.css';

const CLOSE_MS = 200;
const BIO_MAX = 300;
const FIELD_ERRORS = ['firstName', 'lastName', 'city', 'country', 'bio', 'favoriteTitle', 'genreIds'];

function initialValues(profile) {
  return {
    firstName: profile.firstName ?? '',
    lastName: profile.lastName ?? '',
    city: profile.city ?? '',
    country: profile.country ?? '',
    bio: profile.bio ?? '',
    favoriteTitle: profile.favoriteTitle,
    genreIds: profile.genres.map((genre) => genre.id),
  };
}

function sameIds(a, b) {
  if (a.length !== b.length) return false;
  const sorted = [...b].sort((x, y) => x - y);
  return [...a].sort((x, y) => x - y).every((value, index) => value === sorted[index]);
}

function sameTitle(a, b) {
  if (!a || !b) return a === b;
  return a.tmdbId === b.tmdbId && a.mediaType === b.mediaType;
}

function buildChanges(start, current) {
  const changes = {};

  for (const field of ['firstName', 'lastName']) {
    if (current[field].trim() !== start[field].trim()) changes[field] = current[field].trim();
  }

  for (const field of ['city', 'bio']) {
    const before = start[field].trim() || null;
    const after = current[field].trim() || null;
    if (after !== before) changes[field] = after;
  }

  if ((current.country || null) !== (start.country || null)) {
    changes.country = current.country || null;
  }

  if (!sameIds(current.genreIds, start.genreIds)) {
    changes.genreIds = current.genreIds;
  }

  if (!sameTitle(current.favoriteTitle, start.favoriteTitle)) {
    changes.favoriteTitle = current.favoriteTitle
      ? { tmdbId: current.favoriteTitle.tmdbId, mediaType: current.favoriteTitle.mediaType }
      : null;
  }

  return changes;
}

function validate(values) {
  const errors = {};
  if (!values.firstName.trim()) errors.firstName = 'First name is required';
  else if (values.firstName.trim().length > 50) errors.firstName = 'First name is too long';
  if (!values.lastName.trim()) errors.lastName = 'Last name is required';
  else if (values.lastName.trim().length > 50) errors.lastName = 'Last name is too long';
  if (values.city.trim().length > 100) errors.city = 'City name is too long';
  if (values.bio.trim().length > BIO_MAX) errors.bio = `Keep your bio under ${BIO_MAX} characters`;
  return errors;
}

function ProfileDrawer({ profile, section = 'profile', onSaved, onClose }) {
  const uid = useId();
  const headingId = `${uid}-heading`;
  const bioId = `${uid}-bio`;
  const bioCountId = `${uid}-bio-count`;
  const bioErrorId = `${uid}-bio-error`;

  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const formRef = useRef(null);
  const timerRef = useRef(null);
  const startRef = useRef(initialValues(profile));

  const { updateUser } = useAuth();
  const { show } = useToast();

  const [values, setValues] = useState(() => initialValues(profile));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    const unlock = lockScroll();

    const target = panelRef.current?.querySelector(`[data-section="${section}"]`);
    const touch = window.matchMedia('(pointer: coarse)').matches;

    if (target && section !== 'profile') {
      target.scrollIntoView({ block: 'start' });
    }

    if (touch && section === 'profile') {
      panelRef.current?.focus({ preventScroll: true });
    } else {
      target?.querySelector('input, textarea, button')?.focus({ preventScroll: true });
    }

    return () => {
      clearTimeout(timerRef.current);
      unlock();
      if (dialog.open) dialog.close();
    };
  }, [section]);

  useEffect(() => {
    if (focusTick === 0) return;
    formRef.current?.querySelector('[aria-invalid="true"], [data-invalid="true"]')?.focus();
  }, [focusTick]);

  function finish(afterClose) {
    setClosing(true);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timerRef.current = setTimeout(
      () => {
        onClose();
        afterClose?.();
      },
      reduceMotion ? 0 : CLOSE_MS
    );
  }

  function requestClose() {
    if (closing || busy) return;
    finish();
  }

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;

    const found = validate(values);
    setErrors(found);
    setFormError('');

    if (Object.keys(found).length > 0) {
      setFocusTick((tick) => tick + 1);
      return;
    }

    const changes = buildChanges(startRef.current, values);

    if (Object.keys(changes).length === 0) {
      finish();
      return;
    }

    setBusy(true);

    try {
      const user = await updateMyProfile(changes);
      updateUser(user);
      show('Profile updated.');
      finish(onSaved);
    } catch (error) {
      setBusy(false);

      const status = error.response?.status;
      const serverErrors = error.response?.data?.errors;

      if (status === 400 && serverErrors) {
        const fields = {};
        let other = '';
        for (const [key, message] of Object.entries(serverErrors)) {
          const field = key.split('.')[0];
          if (FIELD_ERRORS.includes(field)) fields[field] ??= message;
          else other ||= message;
        }
        setErrors(fields);
        if (fields.genreIds) setFormError(fields.genreIds);
        else if (other) setFormError(other);
        setFocusTick((tick) => tick + 1);
      } else if (status === 502 && changes.favoriteTitle) {
        setErrors({ favoriteTitle: 'We couldn’t check this title right now. Remove it or try again.' });
        setFocusTick((tick) => tick + 1);
      } else if (status === 401) {
        setFormError('Your session has expired. Log in again to save your changes.');
      } else {
        setFormError('We couldn’t save your profile. Please try again.');
      }
    }
  }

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

      <div ref={panelRef} tabIndex={-1} className="auth-drawer__panel">
        <header className="auth-drawer__header">
          <h2 id={headingId} className="eyebrow review-drawer__heading">
            Edit profile
          </h2>
          <button type="button" className="auth-drawer__close" aria-label="Close" onClick={requestClose}>
            <XIcon size={20} />
          </button>
        </header>

        <form ref={formRef} className="auth-drawer__body review-form profile-form" onSubmit={handleSubmit} noValidate>
          <section className="profile-form__section" data-section="profile">
            <h3 className="profile-form__title">About you</h3>

            <div className="auth-form__row">
              <Input
                label="First name"
                name="firstName"
                autoComplete="given-name"
                value={values.firstName}
                onChange={(event) => setField('firstName', event.target.value)}
                error={errors.firstName}
              />
              <Input
                label="Last name"
                name="lastName"
                autoComplete="family-name"
                value={values.lastName}
                onChange={(event) => setField('lastName', event.target.value)}
                error={errors.lastName}
              />
            </div>

            <div className="auth-form__row">
              <Input
                label="City"
                name="city"
                placeholder="Optional"
                autoComplete="address-level2"
                value={values.city}
                onChange={(event) => setField('city', event.target.value)}
                error={errors.city}
              />
              <Select
                label="Country"
                placeholder="Select your country"
                options={countryOptions}
                value={values.country}
                onChange={(value) => setField('country', value)}
              />
            </div>
            {errors.country && (
              <p className="review-form__error" role="alert">
                {errors.country}
              </p>
            )}
          </section>

          <section className="profile-form__section" data-section="bio">
            <div className="review-form__row">
              <label htmlFor={bioId} className="review-form__label">
                Bio <span className="review-form__optional">· optional</span>
              </label>
              <span id={bioCountId} className="review-form__count">
                {values.bio.length} / {BIO_MAX}
              </span>
            </div>
            <textarea
              id={bioId}
              className={`review-form__textarea ${errors.bio ? 'review-form__textarea--error' : ''}`.trim()}
              placeholder="A few words about what you love to watch."
              maxLength={BIO_MAX}
              rows={3}
              value={values.bio}
              aria-invalid={errors.bio ? 'true' : undefined}
              aria-describedby={[bioCountId, errors.bio ? bioErrorId : null].filter(Boolean).join(' ')}
              onChange={(event) => setField('bio', event.target.value)}
            />
            {errors.bio && (
              <p id={bioErrorId} className="review-form__error" role="alert">
                {errors.bio}
              </p>
            )}
          </section>

          <section className="profile-form__section" data-section="favorite">
            <FavoriteTitlePicker
              value={values.favoriteTitle}
              onChange={(title) => setField('favoriteTitle', title)}
              error={errors.favoriteTitle}
            />
          </section>

          <section className="profile-form__section" data-section="genres">
            <GenrePicker value={values.genreIds} onChange={(ids) => setField('genreIds', ids)} />
          </section>

          <p className="review-form__note">Your username and email can’t be changed.</p>

          {formError && (
            <p className="auth-form__error" role="alert">
              {formError}
            </p>
          )}

          <div className="review-form__actions">
            <Button type="submit" className="review-form__submit" aria-disabled={busy}>
              {busy ? 'Saving…' : 'Save changes'}
              <ArrowRightIcon size={18} />
            </Button>
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

export default ProfileDrawer;