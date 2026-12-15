const listeners = new Set();
let waking = false;
let connected = false;

function emit() {
  for (const listener of listeners) listener();
}

export function getWaking() {
  return waking;
}

export function subscribeWaking(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isConnected() {
  return connected;
}

export function markWaking() {
  if (waking) return;
  waking = true;
  emit();
}

export function markConnected() {
  connected = true;
  if (!waking) return;
  waking = false;
  emit();
}

export function markGaveUp() {
  if (!waking) return;
  waking = false;
  emit();
}