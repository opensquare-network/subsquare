import { useCallback } from "react";
import { useChainSettings } from "next-common/context/chain";
import { fetchForeignAssetTransfers } from "next-common/services/assetTransfers/fetchTransfers";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import useTransferHistoryQuery from "../assets/useTransferHistoryQuery";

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
  const load = useCallback(
    (signal) => {
      if (!supportForeignAssets || !domain || !address) return;
      const url = `https://${domain}.statescan.io/graphql`;
      return fetchForeignAssetTransfers({
        url,
        address,
        page,
        pageSize,
        signal,
      });
    },
    [supportForeignAssets, domain, address, page, pageSize],
  );

  return useTransferHistoryQuery(load);
}
