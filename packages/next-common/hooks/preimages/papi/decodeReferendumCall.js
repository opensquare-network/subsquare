import { getCachedMetadata } from "next-common/utils/papi/getCachedMetadata";
import { decodePreimageCall } from "next-common/utils/preimage/decodeCall.mjs";
import { loadBlockMetadata } from "./metadata";

export async function decodeReferendumCall(
  bytes,
  { client, blockHash, loadRelayMetadata, signal },
) {
  // The selected client owns the proposal block. Never send its block hash to
  // the other chain. A fallback can only provide an unconfirmed interpretation.
  let blockMetadata;
  try {
    blockMetadata = await loadBlockMetadata(client, blockHash, signal);
  } catch {
    signal?.throwIfAborted();
  }
  // If the hub block is known but its codec rejects the bytes, changing to a
  // newer hub runtime could misidentify a relay call with the same indexes.
  const tryRelay = Boolean(blockMetadata && loadRelayMetadata);
  const fallback = tryRelay
    ? loadRelayMetadata
    : () => getCachedMetadata(client, signal);
  const sources = [() => blockMetadata, fallback];
  const decoded = await decodePreimageCall(bytes, sources, signal);
  if (!decoded) return null;
  const { proposal, sourceIndex } = decoded;
  if (sourceIndex === 0) return { proposal };
  const source = tryRelay
    ? "current relay chain metadata"
    : "the latest metadata for this chain";
  return {
    proposal,
    warning: `Decoded using ${source}. The call could not be verified at the proposal block.`,
  };
}
