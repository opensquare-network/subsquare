import { backendApi } from "next-common/services/nextApi";

// Share a pending request and cache success for just this deposit snapshot.
export default function createDetailLoader(deposit, url, title, enrich) {
  const listeners = new Set();
  let item;
  let request;

  const unavailable = {
    title,
    ...deposit,
    detailUnavailable: true,
    retryDetail: {
      load,
      subscribe(notify) {
        listeners.add(notify);
        return () => listeners.delete(notify);
      },
      getSnapshot: () => item,
    },
  };

  function publish(next) {
    item = next;
    listeners.forEach((notify) => notify());
  }

  async function fetchDetail() {
    const { result, error } = await backendApi.fetch(url);
    if (error || !result) return unavailable;
    return { ...result, ...deposit, ...enrich?.(result) };
  }

  function load() {
    if (!request) {
      request = fetchDetail()
        .catch(() => unavailable)
        .then((next) => {
          if (next.detailUnavailable) request = null;
          publish(next);
          return next;
        });
      publish(null);
    }
    return request;
  }

  return load;
}
