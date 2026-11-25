const GENRE_LABELS={
    'Science Fiction' : 'Sci-fi',
};

export function formatYear(releaseDate){
    return releaseDate ? releaseDate.slice(0,4) : '';
}

export function formatRating(rating){
    return typeof rating ==='number' ? rating.toFixed(1) : null;
}

export function formatGenres(genreIds,genreMap,limit=2){
    if(!genreMap || !genreIds) return '';

    return genreIds.map((id)=> genreMap.get(id)).filter(Boolean).slice(0,limit)
    .map((name)=> GENRE_LABELS[name] || name).join(' / ');
}

const regionNames=new Intl.DisplayNames(['en'], {type: 'region',fallback: 'code'});

export function formatRuntime(minutes) {
    if(!minutes || minutes<=0) return '';

    const hours=Math.floor(minutes/60);
    const rest=minutes%60;

    if(hours===0) return `${rest}m`;
    return rest ===0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function formatSeasons(count) {
    if(!count) return '';
    return `${count} ${count === 1 ? 'season' : 'seasons'}`;
}

export function formatGenreNames(genres,limit=3){
    return (genres || []).slice(0,limit).map((genre) => GENRE_LABELS[genre.name] || genre.name).join(' / ');
}

export function formatRegionName(code) {
    try {
        return regionNames.of(code) || code;
    } catch {
        return code;
    }
}

export function genreLabel(name) {
    return GENRE_LABELS[name] || name;
}

const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fullDateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' });

export function formatRelativeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);

  if (abs < 60) return 'just now';
  if (abs < 3600) return relativeTime.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relativeTime.format(Math.round(seconds / 3600), 'hour');
  if (abs < 86400 * 30) return relativeTime.format(Math.round(seconds / 86400), 'day');

  return fullDate.format(date);
}

export function formatFullDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : fullDateTime.format(date);
}

const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
export function formatMonthYear(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : monthYear.format(date);
}