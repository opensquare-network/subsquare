import { useEffect, useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import { fetchForeignAssetTransfers } from "next-common/services/assetTransfers/fetchTransfers";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";

export default function useForeignAssetTransfers(
  address,
  page = 0,
  pageSize = 25,
) {
  const { supportForeignAssets, graphqlApiSubDomain, assethubMigration } =
    useChainSettings();
  const domain = isAssetHubMigrated()
    ? assethubMigration?.graphqlApiSubDomain
    : graphqlApiSubDomain;
  const url = domain ? `https://${domain}.statescan.io/graphql` : null;
  const key = `${url ?? ""}|${address ?? ""}|${page}|${pageSize}`;
  const [state, setState] = useState(null);

  useEffect(() => {
    if (!supportForeignAssets || !url || !address) {
      setState({ key, value: [], total: 0, error: null });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setState(null);
    fetchForeignAssetTransfers({ url, address, page, pageSize, signal }).then(
      (result) => {
        if (!signal.aborted) setState({ key, ...result, error: null });
      },
      (error) => {
        if (!signal.aborted) setState({ key, value: [], total: 0, error });
      },
    );
    return () => controller.abort();
  }, [url, address, page, pageSize, supportForeignAssets, key]);

  const current = state?.key === key;
  return {
    value: current ? state.value : [],
    total: current ? state.total : 0,
    loading: !current,
    error: current ? state.error : null,
  };
}
