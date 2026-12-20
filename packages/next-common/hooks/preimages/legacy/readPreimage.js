import { BN_ZERO } from "@polkadot/util";
import { Option } from "@polkadot/types";
import {
  buildNoBytesResult,
  buildBaseResult,
  buildCompletedResult,
  buildPreimageForKey,
  decodeCallBytes,
  extractCallData,
} from "../../usePreimageNewCommon";
import { throwIfAborted } from "../preimageReader";

function parseDeposit(tuple) {
  if (!tuple) return undefined;
  return { who: tuple[0].toString(), amount: tuple[1] };
}

function parseRequested(request, storage) {
  // Early runtimes store an Option without a count or length.
  if (request instanceof Option) return {};
  const count = request.count.toNumber();
  if (storage === "requestStatusFor") {
    return {
      count,
      ticket: parseDeposit(request.maybeTicket.unwrapOr(null)),
      proposalLength: request.maybeLen.unwrapOr(BN_ZERO),
    };
  }
  return {
    count,
    deposit: parseDeposit(request.deposit.unwrapOr(null)),
    proposalLength: request.len.unwrapOr(BN_ZERO),
  };
}

function parseUnrequested(request, storage) {
  const field = storage === "requestStatusFor" ? "ticket" : "deposit";
  if (request instanceof Option) {
    return { [field]: parseDeposit(request.unwrapOr(null)) };
  }
  return { [field]: parseDeposit(request[field]), proposalLength: request.len };
}

function parseStatus(status, storage) {
  if (status.isRequested) {
    return {
      statusName: "requested",
      ...parseRequested(status.asRequested, storage),
    };
  }
  if (status.isUnrequested) {
    return {
      statusName: "unrequested",
      ...parseUnrequested(status.asUnrequested, storage),
    };
  }
  console.error(`Unhandled PalletPreimageRequestStatus type: ${status.type}`);
  return {};
}

export async function readPreimage({
  api,
  storage,
  proposalHash,
  hashOnly,
  signal,
}) {
  throwIfAborted(signal);
  const base = buildBaseResult(proposalHash, hashOnly, api.registry, null);
  if (!api.query.preimage?.[storage]) return base;

  const result = await api.query.preimage[storage](proposalHash);
  throwIfAborted(signal);
  const status = result.unwrapOr(null);
  if (!status) return base;

  const withStatus = { ...base, status, ...parseStatus(status, storage) };
  if (!api.query.preimage?.preimageFor) return withStatus;

  const bytesKey = buildPreimageForKey(
    proposalHash,
    withStatus.proposalLength,
    hashOnly,
  );
  const bytes = await api.query.preimage.preimageFor(...bytesKey);
  throwIfAborted(signal);
  const callData = extractCallData(bytes);
  if (!callData) return buildNoBytesResult(withStatus);

  const decoded = decodeCallBytes(
    callData,
    api.registry,
    withStatus.proposalLength,
  );
  return buildCompletedResult(withStatus, decoded);
}
