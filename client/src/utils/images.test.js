import { describe, expect, it } from 'vitest';
import { backdropSrcSet, posterSrcSet, posterUrl } from './images.js';

describe('images', () => {
  it('builds TMDB URLs and returns null without a path', () => {
    expect(posterUrl('/abc.jpg')).toBe('https://image.tmdb.org/t/p/w500/abc.jpg');
    expect(posterUrl('/abc.jpg', 'w92')).toBe('https://image.tmdb.org/t/p/w92/abc.jpg');
    expect(posterUrl(null)).toBeNull();
  });

  it('offers three poster widths', () => {
    expect(posterSrcSet('/abc.jpg')).toBe(
      'https://image.tmdb.org/t/p/w185/abc.jpg 185w, ' +
        'https://image.tmdb.org/t/p/w342/abc.jpg 342w, ' +
        'https://image.tmdb.org/t/p/w500/abc.jpg 500w'
    );
  });

  it('offers backdrop widths up to 1280', () => {
    const widths = backdropSrcSet('/bg.jpg')
      .split(', ')
      .map((entry) => entry.split(' ')[1]);
    expect(widths).toEqual(['300w', '780w', '1280w']);
  });

  it('has no srcset without a path', () => {
    expect(posterSrcSet(null)).toBeUndefined();
    expect(backdropSrcSet(undefined)).toBeUndefined();
  });
});