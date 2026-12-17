import { useEffect, useState } from "react";
import { useChain } from "next-common/context/chain";
import { gql, request } from "graphql-request";

const assetTransfersQuery = gql`
  query MyQuery($limit: Int!, $offset: Int!, $address: String!) {
    assetTransfers(limit: $limit, offset: $offset, address: $address) {
      transfers {
        assetId
        assetHeight
        balance
        from
        to
        indexer {
          blockHeight
          extrinsicIndex
          eventIndex
          blockTime
        }
      }
      total
    }
  }
`;

const assetMetadataQuery = gql`
  query MyQuery($id: Int!, $height: Int!) {
    asset(id: $id, height: $height) {
      metadata {
        decimals
        symbol
      }
    }
  }
`;

const STATESCAN_CHAIN_URL_MAP = Object.freeze({
  polkadot: "https://ahp-gh-api.statescan.io/graphql",
  westend: "https://westmint-gh-api.statescan.io/graphql",
  kusama: "https://statemine-gh-api.statescan.io/graphql",
});

export default function useTransfersHistory(address, page = 0, page_size = 25) {
  const chain = useChain();
  const url = STATESCAN_CHAIN_URL_MAP[chain];
  const supported = !!url;
  const key = `${chain}|${address ?? ""}|${page}|${page_size}`;
  const [state, setState] = useState({
    key: null,
    status: "loading",
    value: [],
    total: 0,
    error: null,
  });

  useEffect(() => {
    if (!address) {
      setState({ key, status: "success", value: [], total: 0, error: null });
      return undefined;
    }
    if (!supported) {
      setState({
        key,
        status: "error",
        value: [],
        total: 0,
        error: new Error(`Chain ${chain} is not supported.`),
      });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ key, status: "loading", value: [], total: 0, error: null });

    const fetchTransfersData = async () => {
      try {
        const transfersData = await request({
          url,
          document: assetTransfersQuery,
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

        const transfers = transfersData?.assetTransfers?.transfers || [];
        const total = transfersData?.assetTransfers?.total || 0;

        const uniqueAssetKeys = new Set();
        const uniqueAssets = [];
        transfers.forEach((transfer) => {
          const assetKey = `${transfer.assetId}_${transfer.assetHeight}`;
          if (!uniqueAssetKeys.has(assetKey)) {
            uniqueAssetKeys.add(assetKey);
            uniqueAssets.push({
              assetId: transfer.assetId,
              assetHeight: transfer.assetHeight,
            });
          }
        });

        const metadataResults = await Promise.all(
          uniqueAssets.map((asset) =>
            request({
              url,
              document: assetMetadataQuery,
              variables: {
                id: asset.assetId,
                height: asset.assetHeight,
              },
              signal: controller.signal,
            }),
          ),
        );
        if (cancelled) {
          return;
        }

        const metadataMap = new Map();
        uniqueAssets.forEach((asset, index) => {
          metadataMap.set(
            `${asset.assetId}_${asset.assetHeight}`,
            metadataResults[index]?.asset?.metadata,
          );
        });

        const value = transfers.map((transfer) => ({
          ...transfer,
          metadata: metadataMap.get(
            `${transfer.assetId}_${transfer.assetHeight}`,
          ),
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
  }, [chain, address, page, page_size, url, supported, key]);

  const current = state.key === key;
  return {
    value: current ? state.value : [],
    total: current ? state.total : 0,
    loading: current ? state.status === "loading" : true,
    error: current ? state.error : null,
  };
}
