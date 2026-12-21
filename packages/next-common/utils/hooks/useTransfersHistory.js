import { useCallback } from "react";
import { useChain } from "next-common/context/chain";
import useTransferHistoryQuery from "next-common/hooks/assets/useTransferHistoryQuery";
import { fetchAssetTransfers } from "next-common/services/assetTransfers/fetchTransfers";

const STATESCAN_CHAIN_URL_MAP = Object.freeze({
  polkadot: "https://ahp-gh-api.statescan.io/graphql",
  westend: "https://westmint-gh-api.statescan.io/graphql",
  kusama: "https://statemine-gh-api.statescan.io/graphql",
});

export default function useTransfersHistory(address, page = 0, pageSize = 25) {
  const chain = useChain();
  const load = useCallback(
    (signal) => {
      if (!address) return;
      const url = STATESCAN_CHAIN_URL_MAP[chain];
      if (!url) throw new Error(`Chain ${chain} is not supported.`);
      return fetchAssetTransfers({ url, address, page, pageSize, signal });
    },
    [chain, address, page, pageSize],
  );

  return useTransferHistoryQuery(load);
}
