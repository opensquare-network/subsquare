import { createContext, useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RPC_RETRY_DELAY } from "next-common/services/chain/rpcTimeout";
import {
  rpcFailed,
  retryRpc,
  rpcStable,
} from "next-common/store/reducers/nodeSlice";

export const RpcFailoverContext = createContext(null);
const STABLE_AFTER = 60_000;

export function useRpcFailover(url) {
  const dispatch = useDispatch();
  const attempt = useSelector((state) => state.node.attempt ?? 0);
  const exhausted = useSelector((state) => state.node.exhausted);
  const fail = useCallback(
    () => dispatch(rpcFailed({ url, attempt })),
    [dispatch, url, attempt],
  );
  const retry = useCallback(
    () => dispatch(retryRpc({ url, attempt })),
    [dispatch, url, attempt],
  );

  useEffect(() => {
    if (!url) return;
    if (exhausted) {
      const timer = setTimeout(retry, RPC_RETRY_DELAY);
      window.addEventListener("online", retry);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("online", retry);
      };
    }
    const timer = setTimeout(
      () => dispatch(rpcStable({ url, attempt })),
      STABLE_AFTER,
    );
    return () => clearTimeout(timer);
  }, [attempt, dispatch, exhausted, retry, url]);

  return { attempt, fail, retry, exhausted };
}
