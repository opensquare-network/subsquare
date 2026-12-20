import {
  fetchPapiPreimageBytes,
  getPapiStorageValue,
  toPreimageCount,
  toPreimageLength,
  convertPapiDepositTuple,
  getPapiStatusName,
} from "../../useOldPreimageCommon";
import {
  buildNoBytesResult,
  buildBasePapiResult,
} from "../../usePreimageNewCommon";
import { throwIfAborted } from "../preimageReader";
import { decodePreimageWithPapi } from "./decodePreimage";

function parseRequestStatus({ type, value = {} }) {
  if (type === "Requested") {
    return {
      count: toPreimageCount(value.count),
      ticket: convertPapiDepositTuple(value.maybeTicket ?? value.maybe_ticket),
      proposalLength: toPreimageLength(value.maybeLen ?? value.maybe_len),
    };
  }
  if (type === "Unrequested") {
    return {
      ticket: convertPapiDepositTuple(value.ticket),
      proposalLength: toPreimageLength(value.len),
    };
  }
  console.error(`Unhandled PAPI Preimage.RequestStatusFor type: ${type}`);
}

function parseStatus({ type, value = {} }) {
  if (type !== "Requested" && type !== "Unrequested") {
    console.error(`Unhandled PAPI Preimage.StatusFor type: ${type}`);
    return;
  }
  const fields = {
    deposit: convertPapiDepositTuple(value.deposit),
    proposalLength: toPreimageLength(value.len),
  };
  if (type === "Requested") fields.count = toPreimageCount(value.count);
  return fields;
}

const parsers = {
  RequestStatusFor: parseRequestStatus,
  StatusFor: parseStatus,
};

export async function readPreimage({
  proposalHash,
  papi,
  client,
  storage,
  blockHash,
  loadRelayMetadata,
  signal,
}) {
  throwIfAborted(signal);
  const base = buildBasePapiResult(proposalHash, null);
  const entry = papi.query?.Preimage?.[storage];
  if (!entry) return base;

  const status = await getPapiStorageValue(entry, proposalHash, {
    blockHash,
    signal,
  });
  throwIfAborted(signal);
  if (!status) return base;

  const withStatus = {
    ...base,
    status,
    statusName: getPapiStatusName(status),
    ...parsers[storage](status),
  };

  const bytes = await fetchPapiPreimageBytes(
    papi,
    proposalHash,
    withStatus.proposalLength,
    { blockHash, signal },
  );
  throwIfAborted(signal);

  if (!bytes) return buildNoBytesResult(withStatus);

  let decoded;
  try {
    decoded = await decodePreimageWithPapi(withStatus, bytes, {
      client,
      blockHash,
      loadRelayMetadata,
      signal,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    // Decode errors are part of the completed result, not RPC failures.
  }
  throwIfAborted(signal);

  if (!decoded) {
    return {
      ...withStatus,
      isCompleted: true,
      proposalError: "Unable to decode preimage bytes into a valid Call",
    };
  }

  return decoded;
}
