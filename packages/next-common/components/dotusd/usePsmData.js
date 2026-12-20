import { useCallback, useEffect, useRef, useState } from "react";
import { isNil } from "lodash-es";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import { DOT_USD_ASSET_ID } from "./assetMetas";
import { assetIndexFromLocation, buildPsmData } from "./psmUtils";

async function fetchAssetMetadata(api, index, signal) {
  if (isNil(index)) {
    return null;
  }

  return api.query.Assets.Metadata.getValue(index, { signal }).catch(
    () => null,
  );
}

/**
 * Reads the state of the dotUSD PSM instance from Asset Hub. The assembly itself lives in
 * buildPsmData, which is pure and covered by tests.
 */
export async function fetchPsmData(api, internalAssetIndex, signal) {
  if (isNil(internalAssetIndex)) {
    return null;
  }

  const [
    psmEntries,
    externalEntries,
    weightEntries,
    debtEntries,
    feeEntries,
    redemptionEntries,
    adminEntries,
  ] = await Promise.all([
    api.query.Psm.Psm.getEntries({ signal }),
    api.query.Psm.ExternalAssets.getEntries({ signal }),
    api.query.Psm.AssetCeilingWeight.getEntries({ signal }),
    api.query.Psm.PsmDebt.getEntries({ signal }),
    api.query.Psm.MintingFee.getEntries({ signal }),
    api.query.Psm.RedemptionFee.getEntries({ signal }),
    api.query.Psm.PsmAdmin.getEntries({ signal }),
  ]);
  if (signal?.aborted) return null;

  const belongsToInstance = (location) =>
    assetIndexFromLocation(location) === internalAssetIndex;
  const hasInstance = psmEntries.some((entry) =>
    belongsToInstance(entry.keyArgs?.[0]),
  );

  if (!hasInstance) {
    return null;
  }

  // Assets.Metadata only describes local assets, even when a foreign asset shares the index.
  const indices = new Set(
    [
      internalAssetIndex,
      ...externalEntries
        .filter((entry) => belongsToInstance(entry.keyArgs?.[0]))
        .map((entry) => assetIndexFromLocation(entry.keyArgs?.[1])),
    ].filter((index) => !isNil(index)),
  );
  const assetMetadata = new Map(
    await Promise.all(
      [...indices].map(async (index) => [
        index,
        await fetchAssetMetadata(api, index, signal),
      ]),
    ),
  );

  return buildPsmData({
    psmEntries,
    externalEntries,
    weightEntries,
    debtEntries,
    feeEntries,
    redemptionEntries,
    adminEntries,
    assetMetadata,
    internalAssetIndex,
  });
}

export default function usePsmData() {
  const api = useAssetHubPapi();
  const [snapshot, setSnapshot] = useState(null);
  const loadRef = useRef(null);
  // A mint or redeem may finish after a node switch. Refresh the current session
  // and keep its previous snapshot visible while the update is pending.
  const refresh = useCallback(() => loadRef.current?.(), []);

  useEffect(() => {
    setSnapshot(null);
    if (!api) return;

    let controller;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await fetchPsmData(api, DOT_USD_ASSET_ID, signal);
        if (!signal.aborted) setSnapshot({ api, data });
      } catch (error) {
        if (signal.aborted) return;
        console.error("Failed to fetch dotUSD PSM data", error);
        setSnapshot({ api });
      }
    }

    loadRef.current = load;
    load();

    return () => {
      loadRef.current = null;
      controller.abort();
    };
  }, [api]);

  return snapshot && snapshot.api === api
    ? { data: snapshot.data, isLoading: false, refresh }
    : { isLoading: true, refresh };
}
