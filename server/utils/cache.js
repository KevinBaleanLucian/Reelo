export function createCache({ maxEntries = 1000 } = {}) {
  const entries = new Map();
  const inFlight = new Map();

  function get(key) {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      entries.delete(key);
      return undefined;
    }
    entries.delete(key);
    entries.set(key, entry);
    return entry.value;
  }

  function set(key, value, ttlMs) {
    entries.delete(key);
    entries.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (entries.size > maxEntries) {
      entries.delete(entries.keys().next().value);
    }
  }

  async function remember(key, ttlMs, load) {
    const cached = get(key);
    if (cached !== undefined) return cached;

    if (inFlight.has(key)) return inFlight.get(key);

    const promise = (async () => {
      try {
        const value = await load();
        set(key, value, ttlMs);
        return value;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, promise);
    return promise;
  }

  return { get, set, remember, clear: () => entries.clear(), get size() { return entries.size; } };
}