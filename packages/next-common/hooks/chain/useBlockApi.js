import { useEffect, useState } from "react";
import { getChainApiAt } from "next-common/utils/getChainApi";
import { withRpcTimeout } from "next-common/services/chain/rpcTimeout";

// The caller owns the live API. A block lookup owns only its pending result.
export default function useBlockApi(api, block) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    setResult(null);
    if (!api || block == null || block === "") return;

    const controller = new AbortController();
    const { signal } = controller;
    withRpcTimeout(getChainApiAt(api, block), signal).then(
      (blockApi) => {
        if (!signal.aborted) setResult({ api, block, blockApi });
      },
      (error) => {
        if (!signal.aborted) setResult({ api, block, error });
      },
    );
    return () => controller.abort();
  }, [api, block]);

  if (block == null || block === "") return { blockApi: api };
  return result?.api === api && result?.block === block ? result : {};
}
