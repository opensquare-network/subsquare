import { backendApi } from "next-common/services/nextApi";

// Direct links include unindexed posts. Give fast misses a chance to finish
// without the extra reads. Do not add this delay to client-side navigation.
const DOCUMENT_HEAD_START_MS = 20;

export function prepareRouteProps(context, fetchRouteProps) {
  const { id } = context.query;
  let controller;
  let request;
  let timer;

  async function load(signal) {
    const read = signal
      ? (url, params = {}) => backendApi.fetch(url, params, { signal })
      : backendApi.fetch.bind(backendApi);
    return fetchRouteProps({ id, read });
  }

  function preload() {
    controller = new AbortController();
    request = load(controller.signal);
    // A missing post never awaits this promise. A valid post still receives
    // the original rejection even if it arrives before the detail response.
    request.catch(() => {});
  }

  if (context.req?.headers?.["x-nextjs-data"]) preload();
  else timer = setTimeout(preload, DOCUMENT_HEAD_START_MS);

  return {
    get() {
      clearTimeout(timer);
      return request ?? load();
    },
    cancel() {
      clearTimeout(timer);
      controller?.abort();
    },
  };
}
