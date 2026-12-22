import { useMemo } from "react";
import { hexToU8a, isHex } from "@polkadot/util";
import { useContextApi } from "next-common/context/api";

export function useCallFromHexIndexer(blockHeight) {
  if (!blockHeight) {
    return null;
  }

  return {
    blockHeight,
  };
}

function decodeCall(api, input) {
  if (!api || !input) return null;
  const hex = input.startsWith("0x") ? input : `0x${input}`;
  if (hex === "0x" || !isHex(hex)) return null;
  try {
    const call = api.registry.createType("Call", hexToU8a(hex));
    // Some codecs accept trailing bytes. Only preview and submit the exact input.
    return call.toHex() === hex.toLowerCase() ? call : null;
  } catch {
    return null;
  }
}

export default function useCallFromHex(callHex) {
  const api = useContextApi();
  const call = useMemo(() => decodeCall(api, callHex), [api, callHex]);
  return { call, isLoading: !!callHex && !api };
}
