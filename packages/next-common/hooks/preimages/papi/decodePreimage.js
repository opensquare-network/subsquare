import { BN } from "@polkadot/util";
import { getCachedMetadata } from "next-common/utils/papi/getCachedMetadata";
import { preimageLengthWarning } from "next-common/utils/preimage/lengthWarning";
import { getCallData } from "../../useOldPreimageCommon";
import { throwIfAborted } from "../preimageReader";
import { loadBlockMetadata } from "./metadata";

export async function decodePreimageWithPapi(
  base,
  bytes,
  { client, blockHash, loadRelayMetadata, signal },
) {
  throwIfAborted(signal);
  const callData = getCallData(bytes);
  if (!callData || !client) return null;

  const metadata = blockHash
    ? await loadBlockMetadata(client, blockHash, signal)
    : await getCachedMetadata(client, signal);
  throwIfAborted(signal);
  if (!metadata) return null;

  const { decodePreimageCall } = await import(
    "next-common/utils/preimage/decodeCall.mjs"
  );
  const sources = [() => metadata];
  // A pinned storage read must never silently use the current runtime.
  if (!blockHash && loadRelayMetadata) sources.push(loadRelayMetadata);
  const { proposal } = await decodePreimageCall(callData, sources, signal);
  return {
    ...base,
    isCompleted: true,
    proposal,
    proposalError: null,
    proposalLength: base.proposalLength ?? new BN(callData.length),
    proposalWarning: preimageLengthWarning(
      callData.length,
      base.proposalLength?.toNumber(),
    ),
  };
}
