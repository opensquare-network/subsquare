// Each client type has its own pool. Consumers share initialization as well as
// the ready connection, and the last release cancels pending work.
export function createConnectionPool(connect, disconnect) {
  const connections = new Map();
  const ready = new WeakMap();

  function open(key, urls, target) {
    const controller = new AbortController();
    const promise = connect(urls, controller.signal, target);
    const entry = { promise, consumers: 0 };
    connections.set(key, entry);
    function remove() {
      if (connections.get(key) === entry) connections.delete(key);
    }
    promise.then((value) => {
      if (!controller.signal.aborted) ready.set(value, entry);
    }, remove);
    entry.close = () => {
      remove();
      controller.abort();
      promise
        .then(
          (value) => {
            ready.delete(value);
            return disconnect(value);
          },
          () => {},
        )
        .catch((error) => {
          console.warn("Failed to close chain connection", error);
        });
    };
    return entry;
  }

  function lease(entry) {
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
  }

  function acquire(endpoints, target) {
    const urls = [...new Set(endpoints.map(({ url }) => url).filter(Boolean))];
    const key = JSON.stringify([target, urls]);
    return lease(connections.get(key) ?? open(key, urls, target));
  }

  function retain(value) {
    const entry = ready.get(value);
    return entry?.consumers ? lease(entry).release : null;
  }

  return { acquire, retain };
}
