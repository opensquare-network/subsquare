import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { PolkassemblyChains } from "next-common/utils/polkassembly";

// Each visit gets a new identity, including a return to a previous post.
export default function usePolkassemblyPost(id, type = "discussion") {
  const chain = useChain();
  return useMemo(
    () =>
      id == null || !type || !PolkassemblyChains.includes(chain)
        ? null
        : { chain, type, id },
    [chain, type, id],
  );
}
