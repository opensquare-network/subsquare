import { useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import { BN_ZERO } from "@polkadot/util";
import { Option } from "@polkadot/types";
import {
  buildNoBytesResult,
  buildBaseResult,
  buildCompletedResult,
  buildPreimageForKey,
  decodeCallBytes,
  extractCallData,
  isHashOnlyStorageKey,
  parseHashOrBounded,
  resolveInlinePreimage,
} from "./usePreimageNewCommon";
import useSharedPreimageQuery from "./preimages/useSharedPreimageQuery";
import { throwIfAborted } from "./preimages/preimageReader";

function parseTicket(rawTicket) {
  if (!rawTicket) return undefined;
  return { who: rawTicket[0].toString(), amount: rawTicket[1] };
}

function parseRequestStatus(optStatus) {
  const status = optStatus.unwrapOr(null);
  if (!status) return { status: null };

  if (status.isRequested) {
    const req = status.asRequested;
    // Older versions: asRequested is an option with no structured fields.
    if (req instanceof Option) {
      return { status, statusName: "requested" };
    }
    return {
      status,
      statusName: "requested",
      count: req.count.toNumber(),
      ticket: parseTicket(req.maybeTicket.unwrapOr(null)),
      proposalLength: req.maybeLen.unwrapOr(BN_ZERO),
    };
  }

  if (status.isUnrequested) {
    const unreq = status.asUnrequested;
    // Older versions, asUnrequested is an option.
    if (unreq instanceof Option) {
      return {
        status,
        statusName: "unrequested",
        ticket: parseTicket(unreq.unwrapOr(null)),
      };
    }
    return {
      status,
      statusName: "unrequested",
      ticket: parseTicket(unreq.ticket),
      proposalLength: unreq.len,
    };
  }

  console.error(`Unhandled PalletPreimageRequestStatus type: ${status.type}`);
  return { status };
}

async function fetchPreimage(proposalHash, api, hashOnly, signal) {
  throwIfAborted(signal);
  const base = buildBaseResult(proposalHash, hashOnly, api.registry, null);

  if (!api.query.preimage?.requestStatusFor) return base;

  const optStatus = await api.query.preimage.requestStatusFor(proposalHash);
  throwIfAborted(signal);
  const parsedStatus = parseRequestStatus(optStatus);
  const withStatus = { ...base, ...parsedStatus };

  if (!parsedStatus.status) return withStatus;

  if (!api.query.preimage?.preimageFor) return withStatus;

  const bytesKey = buildPreimageForKey(
    proposalHash,
    withStatus.proposalLength,
    hashOnly,
  );
  const optBytes = await api.query.preimage.preimageFor(...bytesKey);
  throwIfAborted(signal);
  const callData = extractCallData(optBytes);

  if (!callData) return buildNoBytesResult(withStatus);

  const decoded = decodeCallBytes(
    callData,
    api.registry,
    withStatus.proposalLength,
  );
  return buildCompletedResult(withStatus, decoded);
}

export default function usePreimage(hashOrBounded) {
  const api = useContextApi();
  const parsed = useMemo(
    () =>
      api && hashOrBounded ? parseHashOrBounded(hashOrBounded, api) : null,
    [api, hashOrBounded],
  );
  const proposalHash = parsed?.proposalHash;
  const inlineData = parsed?.inlineData;
  const cacheKey =
    api && proposalHash
      ? `legacy:request:${proposalHash}:${inlineData ? "inline" : "chain"}`
      : null;

  const { value, loading, error } = useSharedPreimageQuery(
    api,
    cacheKey,
    (signal) => {
      throwIfAborted(signal);
      const hashOnly = isHashOnlyStorageKey(api);

      if (inlineData) {
        return resolveInlinePreimage(proposalHash, hashOnly, api, inlineData);
      }

      return fetchPreimage(proposalHash, api, hashOnly, signal);
    },
  );

  const isStatusLoaded = Boolean(api) && !loading && !error;
  const isPreimageLoaded = isStatusLoaded && Boolean(value?.isCompleted);

  return [value ?? {}, isStatusLoaded, isPreimageLoaded, error];
}
