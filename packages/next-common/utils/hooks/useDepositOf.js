import { useState, useEffect } from "react";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";

const unavailable = { unavailable: true, loading: false };

function readDeposit(deposit) {
  if (!Array.isArray(deposit)) return unavailable;
  // Older runtimes stored the amount before the list of depositors.
  const [seconds, depositRequired] = Array.isArray(deposit[0])
    ? deposit
    : [deposit[1], deposit[0]];
  if (!Array.isArray(seconds) || depositRequired == null) return unavailable;
  return { seconds, depositRequired, loading: false, unavailable: false };
}

export default function useDepositOf(proposalIndex, triggerUpdate) {
  const api = useConditionalContextApi();
  const error = useConditionalContextApiError();
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!api || error || proposalIndex == null) return;
    let cancelled = false;
    async function load() {
      let data;
      try {
        const deposit = await api.query.democracy.depositOf(proposalIndex);
        data = readDeposit(deposit?.toJSON());
      } catch {
        data = unavailable;
      }
      if (!cancelled) setResult({ api, proposalIndex, triggerUpdate, data });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, error, proposalIndex, triggerUpdate]);

  if (error || proposalIndex == null) return unavailable;
  if (
    !api ||
    result?.api !== api ||
    result.proposalIndex !== proposalIndex ||
    result.triggerUpdate !== triggerUpdate
  ) {
    return { loading: true };
  }
  return result.data;
}
