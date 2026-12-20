import { useEffect } from "react";
import getApiProvider from "next-common/services/chain/apis/providers";
import { shallowEqual, useDispatch, useSelector } from "react-redux";
import {
  nodesSelector,
  setNodesDelay,
} from "next-common/store/reducers/nodeSlice";
import { withRpcTimeout } from "../rpcTimeout";
import { measureNodeDelay } from "../measureNodeDelay";

async function preview(url, dispatch, signal) {
  const provider = await getApiProvider(url, signal);
  await provider.isReady;
  signal.throwIfAborted();
  await measureNodeDelay(
    url,
    () => provider.send("system_chain", []),
    dispatch,
    signal,
  );
}

// Keep preview sockets only for the duration of the latency measurement.
export default function useNodePreviews() {
  const dispatch = useDispatch();
  const urls = useSelector(
    (state) => nodesSelector(state).map((node) => node.url),
    shallowEqual,
  );

  useEffect(() => {
    const controllers = urls.map((url) => {
      const controller = new AbortController();
      const { signal } = controller;
      withRpcTimeout(preview(url, dispatch, signal), signal, 10000)
        .catch(() => {
          if (!signal.aborted)
            dispatch(setNodesDelay([{ url, delay: "error" }]));
        })
        .finally(() => controller.abort());
      return controller;
    });
    return () => controllers.forEach((controller) => controller.abort());
  }, [urls, dispatch]);
}
