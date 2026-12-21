import { useMemo } from "react";
import { knownAssetsFirst } from "next-common/services/assets/lists";
import { foreignAssetInfo } from "next-common/utils/consts/foreignAssets";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";

const knownForeignAssetsMap = Object.freeze({
  [Chains.polkadotAssetHub]: foreignAssetInfo,
  [Chains.polkadot]: foreignAssetInfo,
  [Chains.kusamaAssetHub]: foreignAssetInfo,
  [Chains.kusama]: foreignAssetInfo,
});

export default function useSortedForeignAssetMetadata(allMetadata) {
  const chain = useChain();

  return useMemo(
    () =>
      knownAssetsFirst(
        allMetadata,
        Object.keys(knownForeignAssetsMap[chain] || {}),
      ),
    [allMetadata, chain],
  );
}
