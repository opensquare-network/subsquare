import { useEffect, useState } from "react";
import { useChain } from "next-common/context/chain";
import { fetchAssetTransfers } from "next-common/services/assetTransfers/fetchTransfers";

const STATESCAN_CHAIN_URL_MAP = Object.freeze({
  polkadot: "https://ahp-gh-api.statescan.io/graphql",
  westend: "https://westmint-gh-api.statescan.io/graphql",
  kusama: "https://statemine-gh-api.statescan.io/graphql",
});

export default function useTransfersHistory(address, page = 0, pageSize = 25) {
  const chain = useChain();
  const url = STATESCAN_CHAIN_URL_MAP[chain];
  const key = `${chain}|${address ?? ""}|${page}|${pageSize}`;
  const [state, setState] = useState(null);

  useEffect(() => {
    if (!address || !url) {
      const error = address
        ? new Error(`Chain ${chain} is not supported.`)
        : null;
      setState({ key, value: [], total: 0, error });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setState(null);
    fetchAssetTransfers({ url, address, page, pageSize, signal }).then(
      (result) => {
        if (!signal.aborted) setState({ key, ...result, error: null });
      },
      (error) => {
        if (!signal.aborted) setState({ key, value: [], total: 0, error });
      },
    );
    return () => controller.abort();
  }, [chain, address, page, pageSize, url, key]);

  const current = state?.key === key;
  return {
    value: current ? state.value : [],
    total: current ? state.total : 0,
    loading: !current,
    error: current ? state.error : null,
  };
}
