import { useContextPapi } from "next-common/context/papi";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import usePapiStorageValue from "../common/usePapiStorageValue";

export default function useTreasuryCountdownValue(storage) {
  const { api, blockHash, checkPallet } = useContextPapi();
  const pallet = useTreasuryPapiPallet();
  const method = blockHash ? "getValue" : "watchValue";
  const supported =
    api &&
    checkPallet(pallet, storage) &&
    typeof api.query?.[pallet]?.[storage]?.[method] === "function";
  const { result } = usePapiStorageValue({
    api,
    blockHash,
    pallet,
    storage,
    distinguishMissing: true,
    key: supported
      ? `countdown:${pallet}:${storage}:${blockHash ?? "best"}`
      : null,
  });
  // An absent start uses the genesis offset. Pending and failed reads stay unknown.
  return api && !supported ? null : result;
}
