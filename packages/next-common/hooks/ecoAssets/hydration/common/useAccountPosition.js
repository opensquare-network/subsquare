import { useCallback, useEffect, useMemo, useState } from "react";
import { useHydrationApiState } from "next-common/hooks/chain/useHydrationApi";
import {
  parseDepositData,
  parseMappedIds,
  parseNfts,
  parseLiquidityPositions,
} from "../utils/parsers";

async function fetchDeposits(api, nfts, isXyk) {
  if (!nfts.length) return [];
  const warehouse = isXyk
    ? api.query.xykWarehouseLM
    : api.query.omnipoolWarehouseLM;
  const keys = nfts.map(({ instanceId }) => warehouse.deposit.key(instanceId));
  const values = await api.rpc.state.queryStorageAt(keys);
  return parseDepositData(api, nfts, values, isXyk);
}

async function fetchPositions(api, address, isCancelled) {
  const collections = [
    api.consts.omnipool,
    api.consts.omnipoolLiquidityMining,
    api.consts.xykLiquidityMining,
  ];
  const [lp, omni, xyk] = await Promise.all(
    collections.map(async (collection) => {
      const entries = await api.query.uniques.account.entries(
        address,
        collection.nftCollectionId.toString(),
      );
      return parseNfts(entries);
    }),
  );
  if (isCancelled()) return;

  const [mappedIds, omnipoolDeposits, xykDeposits] = await Promise.all([
    omni.length
      ? api.query.omnipoolLiquidityMining.omniPositionId.multi(
          omni.map((nft) => nft.instanceId),
        )
      : [],
    // Only the mapped LP positions contribute to Omnipool farm value.
    fetchDeposits(api, omni, false).catch((error) => {
      console.error("Error reading Hydration Omnipool deposits:", error);
      return [];
    }),
    fetchDeposits(api, xyk, true),
  ]);
  if (isCancelled()) return;

  // A farm and an LP NFT can refer to the same Omnipool position.
  const ids = new Set(lp.map((nft) => nft.instanceId));
  for (const id of parseMappedIds(mappedIds, omni.length)) ids.add(id);
  const positionIds = [...ids];
  const positions = positionIds.length
    ? await api.query.omnipool.positions.multi(positionIds)
    : [];
  return {
    liquidityPositions: parseLiquidityPositions(positions, positionIds),
    omnipoolDeposits,
    xykDeposits,
  };
}

export default function useAccountPositions(address) {
  // This API has the custom OmnipoolLMDeposit and XykLMDeposit types registered.
  const { api, error, retry: reconnect } = useHydrationApiState();
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const request = useMemo(
    () => ({ api, address, attempt }),
    [api, address, attempt],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    const { api, address } = request;
    if (!api || !address) return;
    let cancelled = false;
    fetchPositions(api, address, () => cancelled)
      .then((data) => {
        if (!cancelled) setResult({ request, data });
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Error fetching Hydration account positions:", error);
          setResult({ request, data: null, error: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [request]);

  if (address && error)
    return { data: null, isLoading: false, error, retry: reconnect };
  const current = result?.request === request;
  return {
    data: current ? result.data : null,
    isLoading: Boolean(address && !current),
    error: current && result.error,
    retry,
  };
}
