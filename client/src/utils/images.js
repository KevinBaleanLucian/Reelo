const BASE_URL = 'https://image.tmdb.org/t/p';

function imageUrl(path, size) {
  return path ? `${BASE_URL}/${size}${path}` : null;
}

export function posterUrl(path, size = 'w500') {
  return imageUrl(path, size);
}

export function backdropUrl(path, size = 'w1280') {
  return imageUrl(path, size);
}

export function profileUrl(path, size = 'w185') {
  return imageUrl(path, size);
}

export function logoUrl(path, size = 'w92') {
  return imageUrl(path, size);
}

const POSTER_WIDTHS = [185, 342, 500];
const BACKDROP_WIDTHS = [300, 780, 1280];

function buildSrcSet(path, widths) {
  if (!path) return undefined;
  return widths.map((width) => `${BASE_URL}/w${width}${path} ${width}w`).join(', ');
}

export function posterSrcSet(path) {
  return buildSrcSet(path, POSTER_WIDTHS);
}

export function backdropSrcSet(path) {
  return buildSrcSet(path, BACKDROP_WIDTHS);
}