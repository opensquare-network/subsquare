import { createStateContext } from "react-use";
import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";

export const TABS = Object.freeze({
  assets: 1,
  transfers: 2,
});

const [useActiveTabContext, ActiveTabProvider] = createStateContext(
  TABS.assets,
);

const [useTotalCountsContext, TotalCountsProvider] = createStateContext({
  assets: null,
  transfers: null,
});

const [useAssetsContext, AssetsProvider] = createStateContext();

export { useAssetsContext };

export const useActiveTab = () => {
  const [activeTabId, setActiveTabId] = useActiveTabContext();
  return [activeTabId, setActiveTabId];
};

export function useAssetCount(address, kind = "assets") {
  const api = useContextApi();
  const [{ assets }, setTotals] = useTotalCountsContext();
  const current =
    assets &&
    assets.address === address &&
    assets.api === api &&
    assets.kind === kind;
  const setCount = useCallback(
    (total) => {
      setTotals((prev) => ({ ...prev, assets: { address, api, kind, total } }));
    },
    [address, api, kind, setTotals],
  );
  return [current ? assets.total : undefined, setCount];
}

// Undefined means pending, null means unavailable. Zero is a confirmed count.
export function useTransferCount(address) {
  const [{ transfers }, setTotals] = useTotalCountsContext();
  const current = transfers?.address === address ? transfers : null;
  const setCount = useCallback(
    (total) => {
      setTotals((prev) => {
        // Preserve a confirmed total only while paging the same account.
        const previous = prev.transfers;
        if (previous && previous.address === address) {
          if (previous.total === total) return prev;
          if (previous.total != null && total == null) return prev;
        }
        return { ...prev, transfers: { address, total } };
      });
    },
    [address, setTotals],
  );
  return [current?.total, setCount];
}

export function AssetHubTabsProvider({ children }) {
  return (
    <ActiveTabProvider>
      <TotalCountsProvider>
        <AssetsProvider>{children}</AssetsProvider>
      </TotalCountsProvider>
    </ActiveTabProvider>
  );
}
