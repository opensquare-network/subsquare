import useChainApi from "next-common/hooks/chain/useChainApi";
import { isRelayChain } from "next-common/utils/chain";
import teleportFromRelayChainToParaChain, {
  getParaChainId,
} from "./teleportFromRelayChainToParaChain";
import teleportFromParaChainToRelayChain from "./teleportFromParaChainToRelayChain";
import teleportFromParaChainToParaChain from "./teleportFromParaChainToParaChain";
import { useCallback } from "react";

export function useTeleportApis(sourceChain, destinationChain) {
  const sourceApi = useChainApi(sourceChain);
  const destinationApi = useChainApi(destinationChain);
  return { sourceApi, destinationApi };
}

export function useGetTeleportTxFunc({
  sourceApi,
  sourceChain,
  destinationChain,
}) {
  return useCallback(
    (transferToAddress, amount) => {
      if (!sourceApi) {
        throw new Error("Chain network is not connected yet");
      }

      if (isRelayChain(sourceChain)) {
        const paraChainId = getParaChainId(destinationChain);
        return teleportFromRelayChainToParaChain({
          sourceApi,
          transferToAddress,
          amount,
          paraChainId,
        });
      } else if (isRelayChain(destinationChain)) {
        return teleportFromParaChainToRelayChain({
          sourceApi,
          transferToAddress,
          amount,
        });
      } else {
        const paraChainId = getParaChainId(destinationChain);
        return teleportFromParaChainToParaChain({
          sourceApi,
          transferToAddress,
          amount,
          paraChainId,
        });
      }
    },
    [sourceApi, sourceChain, destinationChain],
  );
}
