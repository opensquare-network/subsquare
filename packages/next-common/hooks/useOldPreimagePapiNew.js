import { useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import {
  fetchPapiPreimageBytes,
  decodePreimageWithPapi,
  getPapiStorageValue,
  toPreimageCount,
  toPreimageLength,
  convertPapiDepositTuple,
  getPapiStatusName,
} from "./useOldPreimageCommon";
import {
  parsePapiHashOrBounded,
  buildNoBytesResult,
  buildBasePapiResult,
  resolveInlinePapiPreimage,
} from "./usePreimageNewCommon";
import useSharedPreimageQuery from "./preimages/useSharedPreimageQuery";
import { throwIfAborted } from "./preimages/preimageReader";

function parsePapiStatusFor(rawStatus) {
  if (!rawStatus) return { status: null };

  const statusName = getPapiStatusName(rawStatus);
  const { type, value = {} } = rawStatus;
  const result = { status: rawStatus, statusName };

  if (type === "Requested") {
    result.count = toPreimageCount(value.count);
    result.deposit = convertPapiDepositTuple(value.deposit);
    result.proposalLength = toPreimageLength(value.len);
  } else if (type === "Unrequested") {
    result.deposit = convertPapiDepositTuple(value.deposit);
    result.proposalLength = toPreimageLength(value.len);
  } else {
    console.error(`Unhandled PAPI Preimage.StatusFor type: ${type}`);
  }

  return result;
}

async function fetchOldPapiPreimage(
  proposalHash,
  papi,
  client,
  { blockHash, signal },
) {
  throwIfAborted(signal);
  const base = buildBasePapiResult(proposalHash, null);

  if (!papi.query?.Preimage?.StatusFor) return base;

  const rawStatus = await getPapiStorageValue(
    papi.query.Preimage.StatusFor,
    proposalHash,
    { blockHash, signal },
  );
  throwIfAborted(signal);

  const parsedStatus = parsePapiStatusFor(rawStatus);
  const withStatus = { ...base, ...parsedStatus };

  if (!parsedStatus.status) return withStatus;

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
    decoded = await decodePreimageWithPapi(withStatus, bytes, client, signal);
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    // ignore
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

export default function useOldPreimagePapi(hashOrBounded) {
  const { api: papi, client, blockHash } = useContextPapi();
  const parsed = useMemo(
    () => (hashOrBounded ? parsePapiHashOrBounded(hashOrBounded) : null),
    [hashOrBounded],
  );
  const proposalHash = parsed?.proposalHash;
  const inlineData = parsed?.inlineData;
  const resource = papi && client ? client : null;
  const cacheKey =
    resource && proposalHash
      ? `papi:status:${blockHash || "latest"}:${proposalHash}:${
          inlineData ? "inline" : "chain"
        }`
      : null;

  const { value, loading, error } = useSharedPreimageQuery(
    resource,
    cacheKey,
    (signal) => {
      throwIfAborted(signal);
      if (inlineData) {
        return resolveInlinePapiPreimage(
          proposalHash,
          inlineData,
          client,
          signal,
        );
      }
      return fetchOldPapiPreimage(proposalHash, papi, client, {
        blockHash,
        signal,
      });
    },
  );

  const isStatusLoaded = Boolean(papi) && Boolean(client) && !loading && !error;
  const isPreimageLoaded = isStatusLoaded && Boolean(value?.isCompleted);

  return [value ?? {}, isStatusLoaded, isPreimageLoaded, error];
}
