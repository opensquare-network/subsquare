const cacheByResource = new WeakMap();

export function throwIfAborted(signal) {
  if (!signal?.aborted) {
    return;
  }

  const error = new Error("Preimage read aborted");
  error.name = "AbortError";
  throw error;
}

function getEntries(resource) {
  let entries = cacheByResource.get(resource);
  if (!entries) {
    entries = new Map();
    cacheByResource.set(resource, entries);
  }
  return entries;
}

export function readSharedPreimage(resource, key, load) {
  if (!resource || !key) {
    return null;
  }

  const entries = getEntries(resource);
  let entry = entries.get(key);

  if (!entry) {
    const controller = new AbortController();
    entry = {
      controller,
      readers: new Set(),
      settled: false,
    };
    entry.promise = Promise.resolve().then(() => {
      throwIfAborted(controller.signal);
      return load(controller.signal);
    });
    entries.set(key, entry);

    entry.promise.then(
      () => {
        entry.settled = true;
        if (entries.get(key) === entry && entry.readers.size === 0) {
          entries.delete(key);
        }
      },
      () => {
        entry.settled = true;
        if (entries.get(key) === entry) {
          entries.delete(key);
        }
      },
    );
  }

  const reader = {};
  entry.readers.add(reader);

  let released = false;
  return {
    promise: entry.promise,
    signal: entry.controller.signal,
    release() {
      if (released) {
        return;
      }
      released = true;
      entry.readers.delete(reader);

      if (entries.get(key) === entry && entry.readers.size === 0) {
        entries.delete(key);
        if (!entry.settled) {
          entry.controller.abort();
        }
      }
    },
  };
}
