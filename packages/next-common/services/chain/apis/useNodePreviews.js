import { useEffect } from "react";
import getApiProvider from "next-common/services/chain/apis/providers";
import { shallowEqual, useDispatch, useSelector } from "react-redux";
import {
  currentNodeSelector,
  nodesSelector,
  setNodePreviewDelays,
} from "next-common/store/reducers/nodeSlice";
import { CHECK_TIMEOUT, withRpcTimeout } from "../rpcTimeout";
import { measureNodeDelay } from "../measureNodeDelay";

async function preview(url, signal) {
  const provider = await getApiProvider(url, signal);
  await provider.isReady;
  signal.throwIfAborted();
  return measureNodeDelay(() => provider.send("system_chain", []));
}

function candidateUrls(state) {
  const urls = new Set(nodesSelector(state).map((node) => node.url));
  urls.delete(currentNodeSelector(state));
  return [...urls];
}

// Keep preview sockets only for the duration of the latency measurement.
export default function useNodePreviews() {
  const dispatch = useDispatch();
  const urls = useSelector(candidateUrls, shallowEqual);

  useEffect(() => {
    dispatch(setNodePreviewDelays(urls.map((url) => ({ url }))));
    const controllers = urls.map((url) => {
      const controller = new AbortController();
      const { signal } = controller;
      const publish = (delay) => {
        if (!signal.aborted) dispatch(setNodePreviewDelays([{ url, delay }]));
      };
      withRpcTimeout(preview(url, signal), signal, CHECK_TIMEOUT)
        .then(publish, () => publish("error"))
        .finally(() => controller.abort());
      return controller;
    });
    return () => controllers.forEach((controller) => controller.abort());
  }, [urls, dispatch]);
}
