import { useEffect, useState } from "react";
import useChainOrScanHeight from "next-common/hooks/height";
import getKintElectorate from "next-common/utils/democracy/electorate/kintsugi";
import getElectorate from "next-common/utils/democracy/electorate";

export default function useElectorate(api, finished, indexed, kintsugi) {
  const height = useChainOrScanHeight();
  const [result, setResult] = useState(null);
  const needsLive = !!api && !finished && indexed == null;
  useEffect(() => {
    if (!needsLive) return;
    let cancelled = false;
    const load = kintsugi ? getKintElectorate : getElectorate;
    load(api, height).then(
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
  }, [api, height, needsLive, kintsugi]);
  const current = needsLive && result?.api === api;
  return {
    electorate: indexed ?? (current ? result.value : null) ?? 0,
    loadingElectorate: needsLive && !current,
  };
}
