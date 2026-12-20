// Each client type has its own pool. Consumers share initialization as well as
// the ready connection, and the last release cancels pending work.
export function createConnectionPool(connect, disconnect) {
  const connections = new Map();

  function open(key, urls, target) {
    const controller = new AbortController();
    const promise = connect(urls, controller.signal, target);
    const entry = { promise, consumers: 0 };
    connections.set(key, entry);
    function remove() {
      if (connections.get(key) === entry) connections.delete(key);
    }
    promise.catch(remove);
    entry.close = () => {
      remove();
      controller.abort();
      promise
        .then(disconnect, () => {})
        .catch((error) => {
          console.warn("Failed to close chain connection", error);
        });
    };
    return entry;
  }

  return function acquire(endpoints, target) {
    const urls = [...new Set(endpoints.map(({ url }) => url).filter(Boolean))];
    const key = JSON.stringify([target, urls]);
    const entry = connections.get(key) ?? open(key, urls, target);
    entry.consumers++;
    let released = false;
    return {
      promise: entry.promise,
      release() {
        if (released) return;
        released = true;
        entry.consumers--;
        if (entry.consumers === 0) entry.close();
      },
    };
  };
}
