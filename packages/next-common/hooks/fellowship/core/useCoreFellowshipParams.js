import { useState, useEffect } from "react";
import { useCoreFellowshipPallet } from "next-common/context/collectives/collectives";
import { useContextApi } from "next-common/context/api";

export default function useCoreFellowshipParams() {
  const api = useContextApi();
  const corePallet = useCoreFellowshipPallet();
  const [result, setResult] = useState(null);

  useEffect(() => {
    const query = api?.query?.[corePallet]?.params;
    if (!query) return;
    let cancelled = false;
    async function load() {
      try {
        const raw = await query();
        if (!cancelled) setResult({ api, corePallet, params: raw.toJSON() });
      } catch (error) {
        if (!cancelled) console.error(error);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, corePallet]);

  const params =
    result && result.api === api && result.corePallet === corePallet
      ? result.params
      : null;
  return { params, isLoading: !params };
}
