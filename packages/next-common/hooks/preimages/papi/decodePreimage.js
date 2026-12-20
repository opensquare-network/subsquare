import { BN } from "@polkadot/util";
import { getCachedMetadata } from "next-common/utils/papi/getCachedMetadata";
import { preimageLengthWarning } from "next-common/utils/preimage/lengthWarning";
import { getCallData } from "../../useOldPreimageCommon";
import { throwIfAborted } from "../preimageReader";

export async function decodePreimageWithPapi(base, bytes, client, signal) {
  throwIfAborted(signal);
  const callData = getCallData(bytes);
  if (!callData || !client) return null;

  const metadata = await getCachedMetadata(client);
  throwIfAborted(signal);
  if (!metadata) return null;

  const { decodePreimageCall } = await import(
    "next-common/utils/preimage/decodeCall.mjs"
  );
  const { proposal } = await decodePreimageCall(
    callData,
    [() => metadata],
    signal,
  );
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
