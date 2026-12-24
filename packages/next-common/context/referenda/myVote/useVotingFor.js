import { useContextPapi } from "next-common/context/papi";
import usePapiStorageValue from "next-common/hooks/common/usePapiStorageValue";

export default function useVotingFor(address, trackId) {
  const { api, blockHash, checkPallet } = useContextPapi();
  const available = checkPallet("ConvictionVoting", "VotingFor");
  const { result } = usePapiStorageValue({
    api,
    blockHash,
    pallet: "ConvictionVoting",
    storage: "VotingFor",
    args: [address, trackId],
    key:
      api && available && address && trackId != null
        ? `VotingFor:${blockHash || "best"}:${address}:${trackId}`
        : null,
  });
  return result ?? null;
}
