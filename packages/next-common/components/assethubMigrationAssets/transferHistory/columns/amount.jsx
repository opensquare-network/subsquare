import { useChain, useChainSettings } from "next-common/context/chain";
import createAmountColumn from "./createAmountColumn";
import { checkIsNativeAsset } from "./token";

export function useAssetsTransfersHistoryAmountColumn() {
  const chain = useChain();
  const settings = useChainSettings();

  return createAmountColumn((item) =>
    checkIsNativeAsset(chain, item.isNativeAsset) ? settings : item.metadata,
  );
}
