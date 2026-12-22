import { useEffect, useMemo, useState } from "react";
import { useHydrationApiState } from "next-common/hooks/chain/useHydrationApi";
import {
  parseDepositData,
  parseNfts,
  parseLiquidityPositions,
} from "../utils/parsers";

async function readOrEmpty(read) {
  try {
    return await read();
  } catch (error) {
    console.error("Error reading Hydration positions:", error);
    return [];
  }
}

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
    collections.map((collection) =>
      readOrEmpty(async () => {
        const entries = await api.query.uniques.account.entries(
          address,
          collection.nftCollectionId.toString(),
        );
        return parseNfts(entries);
      }),
    ),
  );
  if (isCancelled()) return;

  const [mappedIds, omnipoolDeposits, xykDeposits] = await Promise.all([
    omni.length
      ? readOrEmpty(() =>
          api.query.omnipoolLiquidityMining.omniPositionId.multi(
            omni.map((nft) => nft.instanceId),
          ),
        )
      : [],
    readOrEmpty(() => fetchDeposits(api, omni, false)),
    readOrEmpty(() => fetchDeposits(api, xyk, true)),
  ]);
  if (isCancelled()) return;

  // A farm and an LP NFT can refer to the same Omnipool position.
  const ids = new Set(lp.map((nft) => nft.instanceId));
  for (const option of mappedIds) {
    if (option == null || option.isNone) continue;
    const id = option.isSome ? option.unwrap() : option;
    ids.add(id.toString());
  }
  const positionIds = [...ids];
  const positions = positionIds.length
    ? await readOrEmpty(() => api.query.omnipool.positions.multi(positionIds))
    : [];
  return {
    liquidityPositions: parseLiquidityPositions(positions, positionIds),
    omnipoolDeposits,
    xykDeposits,
  };
}

export default function useAccountPositions(address) {
  // This API has the custom OmnipoolLMDeposit and XykLMDeposit types registered.
  const { api, error, retry } = useHydrationApiState();
  const request = useMemo(() => ({ api, address }), [api, address]);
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
          setResult({ request, data: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [request]);

  if (address && error) return { data: null, isLoading: false, error, retry };
  const current = result?.request === request;
  return {
    data: current ? result.data : null,
    isLoading: Boolean(address && !current),
  };
}
