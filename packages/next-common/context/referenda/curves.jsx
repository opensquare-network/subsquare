import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { backendApi } from "next-common/services/nextApi";
import PopupOpenStateProvider from "next-common/context/popup/switch";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useChain } from "next-common/context/chain";
import { useReferendaPallet } from "next-common/context/referenda/pallet";
import pallets from "next-common/utils/referendum/pallets";

const TallyHistoryContext = createContext(null);
const paths = {
  [pallets.openGov]: "gov2/referenda",
  [pallets.fellowship]: "fellowship/referenda",
};

export function ReferendumCurvesProvider({ index, children }) {
  const chain = useChain();
  const pallet = useReferendaPallet();
  const path = paths[pallet];
  if (!path) return children;

  return (
    <TallyHistoryProvider
      key={`${chain}:${pallet}:${index}`}
      url={index == null ? null : `${path}/${index}/tally-history`}
    >
      {pallet === pallets.openGov ? (
        <PopupOpenStateProvider>{children}</PopupOpenStateProvider>
      ) : (
        children
      )}
    </TallyHistoryProvider>
  );
}

function TallyHistoryProvider({ url, children }) {
  const [requested, setRequested] = useState(false);
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(url, {}, { signal });
      if (error || !Array.isArray(result)) {
        throw error ?? new Error("Invalid tally history");
      }
      return result;
    },
    [url],
  );
  const query = useAsyncQuery(requested && url ? load : null);
  // The next chart mount can retry a failure. An empty array is a success.
  useEffect(() => {
    if (query?.failed) setRequested(false);
  }, [query]);
  const history = query?.value ?? null;
  const value = useMemo(() => ({ history, setRequested }), [history]);
  return (
    <TallyHistoryContext.Provider value={value}>
      {children}
    </TallyHistoryContext.Provider>
  );
}

export function useReferendaTallyHistory() {
  const { history, setRequested } = useContext(TallyHistoryContext) ?? {};
  // Both chart entry points share one read, started only when a chart mounts.
  useEffect(() => {
    setRequested?.(true);
  }, [setRequested]);
  return history ?? null;
}
