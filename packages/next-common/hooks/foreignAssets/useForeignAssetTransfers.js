import { useEffect, useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import { gql, request } from "graphql-request";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";

const foreignAssetTransfersQuery = gql`
  query MyQuery($limit: Int!, $offset: Int!, $address: String!) {
    foreignAssetTransfers(limit: $limit, offset: $offset, address: $address) {
      total
      limit
      offset
      transfers {
        assetId
        balance
        from
        to
        indexer {
          blockHash
          blockHeight
          blockTime
          chain
          eventIndex
          extrinsicIndex
        }
      }
    }
  }
`;

const foreignAssetMetaDataQuery = gql`
  query MyQuery($assetId: String!) {
    foreignAsset(id: $assetId) {
      location
      metadata {
        decimals
        deposit
        isFrozen
        name
        symbol
      }
    }
  }
`;

export default function useForeignAssetTransfers(
  address,
  page = 0,
  page_size = 25,
) {
  const { supportForeignAssets, graphqlApiSubDomain, assethubMigration } =
    useChainSettings();
  const domain = isAssetHubMigrated()
    ? assethubMigration?.graphqlApiSubDomain
    : graphqlApiSubDomain;
  const url = domain ? `https://${domain}.statescan.io/graphql` : null;
  const key = `${url ?? ""}|${address ?? ""}|${page}|${page_size}`;
  const [state, setState] = useState({
    key: null,
    status: "loading",
    value: [],
    total: 0,
    error: null,
  });

  useEffect(() => {
    if (!supportForeignAssets || !url || !address) {
      setState({ key, status: "success", value: [], total: 0, error: null });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ key, status: "loading", value: [], total: 0, error: null });

    const fetchTransfersData = async () => {
      try {
        const transfersData = await request({
          url,
          document: foreignAssetTransfersQuery,
          variables: {
            limit: page_size,
            offset: page * page_size,
            address,
          },
          signal: controller.signal,
        });
        if (cancelled) {
          return;
        }

        const transfers = transfersData?.foreignAssetTransfers?.transfers || [];
        const total = transfersData?.foreignAssetTransfers?.total || 0;

        const uniqueAssetIds = new Set();
        const uniqueAssets = [];
        transfers.forEach((transfer) => {
          if (!uniqueAssetIds.has(transfer.assetId)) {
            uniqueAssetIds.add(transfer.assetId);
            uniqueAssets.push({ assetId: transfer.assetId });
          }
        });

        const metadataResults = await Promise.all(
          uniqueAssets.map((asset) =>
            request({
              url,
              document: foreignAssetMetaDataQuery,
              variables: { assetId: asset.assetId },
              signal: controller.signal,
            }),
          ),
        );
        if (cancelled) {
          return;
        }

        const metadataMap = new Map();
        uniqueAssets.forEach((asset, index) => {
          const { location, metadata } =
            metadataResults[index]?.foreignAsset || {};
          metadataMap.set(asset.assetId, {
            location,
            ...metadata,
          });
        });

        const value = transfers.map((transfer) => ({
          ...transfer,
          metadata: metadataMap.get(transfer.assetId),
        }));

        setState({ key, status: "success", value, total, error: null });
      } catch (error) {
        if (cancelled) {
          return;
        }
        setState({ key, status: "error", value: [], total: 0, error });
      }
    };

    fetchTransfersData();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, address, page, page_size, supportForeignAssets, key]);

  const current = state.key === key;
  return {
    value: current ? state.value : [],
    total: current ? state.total : 0,
    loading: current ? state.status === "loading" : true,
    error: current ? state.error : null,
  };
}
