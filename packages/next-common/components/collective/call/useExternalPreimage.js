import { useMemo } from "react";
import normalizeCall from "next-common/components/democracy/metadata/normalize";
import useBlockPreimage from "next-common/hooks/preimages/useBlockPreimage";
import getExternalProposalHash from "./external";

export default function useExternalPreimage(call) {
  const { hash, len } = getExternalProposalHash(call) ?? {};
  const { preimage, hex } = useBlockPreimage(len == null ? null : hash, len);
  return useMemo(() => {
    if (!preimage) return null;
    try {
      return { hash, hex, normalized: normalizeCall(preimage) };
    } catch {
      return null;
    }
  }, [hash, preimage, hex]);
}
