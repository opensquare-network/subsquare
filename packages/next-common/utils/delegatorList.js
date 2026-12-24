// Reuse an expensive table scan across addresses and tracks. Expiry is checked
// on demand only, and never starts another scan while one is still running.
function createReader(api, scan, select) {
  let request, expires;
  return async (address, trackId) => {
    if (!request || Date.now() >= expires) {
      expires = Infinity;
      request = scan(api).then(
        (rows) => {
          expires = Date.now() + 60_000;
          return rows;
        },
        (error) => {
          request = null;
          throw error;
        },
      );
    }
    return select(await request, address, trackId);
  };
}

export function createDelegatorList(scan, select) {
  const listeners = new Set();
  let readers = new WeakMap();
  function getReader(api) {
    if (!api) return null;
    if (!readers.has(api)) readers.set(api, createReader(api, scan, select));
    return readers.get(api);
  }
  return {
    get: async (api, ...args) => getReader(api)?.(...args) ?? [],
    getReader,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear(api) {
      // A retired reader can finish without writing to its replacement.
      if (api) readers.delete(api);
      else readers = new WeakMap();
      listeners.forEach((notify) => notify());
    },
  };
}

export async function atBestBlock(api) {
  if (!api.at || !api.rpc?.chain?.getHeader) return api;
  const header = await api.rpc.chain.getHeader();
  return api.at(header.hash);
}
