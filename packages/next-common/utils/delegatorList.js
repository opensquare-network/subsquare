// Keep the last completed scan visible to every address and track while the
// next one runs. Expiry is checked on demand, never on a timer.
function createReader(api, scan, live, notify) {
  let request, expires, refreshing;
  const reader = { load, refresh: live ? refresh : undefined, snapshot: {} };

  function refresh({ ifStale = false } = {}) {
    return load(!ifStale);
  }

  function load(force = false) {
    // A click can supersede an initial read, but any refresh already in
    // progress is shared by clicks, focus events and newly opened details.
    if (refreshing || (!force && request && Date.now() < expires))
      return request;
    refreshing = force || !!request;
    expires = Infinity;
    const pending = scan(api);
    request = pending;
    function publish(result) {
      if (request !== pending) return;
      refreshing = false;
      expires = live ? Date.now() + 60_000 : Infinity;
      if (result.error) request = null;
      reader.snapshot = result;
      notify();
    }
    pending.then(
      (rows) => publish({ rows: rows ?? [] }),
      (error) => publish({ rows: reader.snapshot.rows, error }),
    );
    return pending;
  }
  return reader;
}

export function createDelegatorList(scan, select, isLive = (api) => !!api.rpc) {
  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());
  // Block-bound queries have no live RPC and never need invalidation.
  const historical = new WeakMap();
  let readers = new WeakMap();
  function getReader(api) {
    if (!api) return null;
    const live = isLive(api);
    const cache = live ? readers : historical;
    if (!cache.has(api)) cache.set(api, createReader(api, scan, live, notify));
    return cache.get(api);
  }
  return {
    get: async (api, ...args) =>
      api ? select(await getReader(api).load(), ...args) : [],
    getReader,
    select,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear(api) {
      // A retired reader can finish without writing to its replacement.
      if (api) readers.delete(api);
      else readers = new WeakMap();
      notify();
    },
  };
}

export async function atBestBlock(api) {
  if (!api.at || !api.rpc?.chain?.getHeader) return api;
  const header = await api.rpc.chain.getHeader();
  return api.at(header.hash);
}
