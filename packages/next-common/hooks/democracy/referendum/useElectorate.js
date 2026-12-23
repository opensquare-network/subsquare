import { useEffect, useState } from "react";
import useChainOrScanHeight from "next-common/hooks/height";
import getElectorate from "next-common/utils/democracy/electorate";

export default function useElectorate(api, finished, indexed) {
  const height = useChainOrScanHeight();
  const [result, setResult] = useState(null);
  const needsLive = !!api && !finished && indexed == null;
  useEffect(() => {
    if (!needsLive) return;
    let cancelled = false;
    getElectorate(api).then(
      (value) => {
        if (!cancelled) setResult({ api, value });
      },
      () => {
        if (!cancelled) setResult({ api, value: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, height, needsLive]);
  const current = needsLive && result?.api === api;
  return {
    electorate: indexed ?? (current ? result.value : null) ?? 0,
    loadingElectorate: needsLive && !current,
  };
}
