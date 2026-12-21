import { isAddress } from "@polkadot/util-crypto";
import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { isKusamaChain, isPolkadotChain } from "next-common/utils/chain";

export default function useIsRelativesApiAvailable(address) {
  const chain = useChain();
  const supported = isKusamaChain(chain) || isPolkadotChain(chain);

  return useMemo(
    () => supported && address !== "" && isAddress(address),
    [supported, address],
  );
}
