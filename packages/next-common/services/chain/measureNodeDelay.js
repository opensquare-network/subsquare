import { setNodesDelay } from "next-common/store/reducers/nodeSlice";

export async function measureNodeDelay(url, ping, dispatch, signal) {
  const start = Date.now();
  await ping();
  if (!signal.aborted)
    dispatch(setNodesDelay([{ url, delay: Date.now() - start }]));
}
