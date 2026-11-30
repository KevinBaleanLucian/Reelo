const regionNames = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });

export function isRegionCode(value) {
  if (typeof value !== 'string' || !/^[A-Z]{2}$/.test(value) || value === 'ZZ') return false;

  try {
    return regionNames.of(value) !== undefined;
  } catch {
    return false;
  }
}