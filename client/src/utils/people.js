export function personName(person) {
  const full = `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim();
  return full || person.username;
}

export function personInitials(person) {
  const initials = `${person.firstName?.[0] ?? ''}${person.lastName?.[0] ?? ''}`.toUpperCase();
  return initials || person.username[0].toUpperCase();
}