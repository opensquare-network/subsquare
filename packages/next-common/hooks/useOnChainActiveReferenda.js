import { useContextApi } from "next-common/context/api";
import { extractReferendumCall } from "next-common/utils/preimage";
import { useCallback, useEffect, useReducer, useState } from "react";
import useAsyncQuery from "./useAsyncQuery";

async function extractActiveReferenda(api, entries) {
  const referenda = await Promise.all(
    entries.map(
      async ([
        {
          args: [id],
        },
        data,
      ]) => {
        const unwrappedData = data.unwrap();
        if (!unwrappedData?.isOngoing) {
          return null;
        }
        const referendumIndex = id.toNumber();
        const referendum = unwrappedData.asOngoing;
        let call;
        try {
          call = await extractReferendumCall(api, referendum);
        } catch {
          call = null;
        }

        return { referendumIndex, referendum, call };
      },
    ),
  );
  return referenda.filter(Boolean);
}

export function useOnChainActiveReferenda(pallet) {
  const api = useContextApi();
  const [activeReferenda, setActiveReferenda] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshId, setRefreshId] = useState(0);

  const fetch = useCallback(() => {
    setRefreshId((id) => id + 1);
  }, []);

  useEffect(() => {
    if (!api || !api.query?.[pallet]) {
      return;
    }

    let cancelled = false;

    api.query[pallet].referendumInfoFor
      .entries()
      .then((entries) => extractActiveReferenda(api, entries))
      .then((activeReferenda) => {
        if (cancelled) {
          return;
        }
        setActiveReferenda(activeReferenda);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [api, pallet, refreshId]);

  return { activeReferenda, isLoading, fetch };
}

function activeIndexes(entries) {
  const indexes = [];
  for (const [key, data] of entries) {
    if (!data.isNone && data.unwrap()?.isOngoing)
      indexes.push(key.args[0].toNumber());
  }
  return indexes;
}

// The OpenGov filter only needs ongoing indexes. Full providers keep their
// call decoding and retain the previous result while refreshing.
export function useActiveReferendaIndexes() {
  const api = useContextApi();
  const [refreshId, fetch] = useReducer((id) => id + 1, 0);
  const read = useCallback(
    () => api.query.referenda.referendumInfoFor.entries(),
    // Retry with the same API after an RPC failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, refreshId],
  );
  const result = useAsyncQuery(api ? read : null, activeIndexes);
  return {
    value: result?.value,
    isLoading: !result,
    failed: !!result?.failed,
    fetch,
  };
}
