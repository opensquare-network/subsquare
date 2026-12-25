import { useCallback, useMemo } from "react";
import { partition } from "lodash-es";
import { emptyFellowshipVotes } from "next-common/context/collectives/fellowshipVotesContext";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useIsReferendumFinalState } from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { backendApi } from "next-common/services/nextApi";
import { useRankedCollectivePallet } from "next-common/context/collectives/collectives";

/**
 * // Fellowship voting storage: (pollIndex, address, VoteRecord)
 * // key u8a[] composition:
 * // 1. section + method = 32;
 * // 2. pollIndex blake_128 hash = 16;
 * // 3. pollIndex U16 4;
 * // 4. account twox_64 hash = 8;
 * // 5. account = 32;
 * // total = 92
 */
function extractPollIndexAndAddress(storageKey = []) {
  const pollIndex = storageKey.args[0].toNumber();
  const address = storageKey.args[1].toString();

  return {
    pollIndex,
    address,
  };
}

export function normalizeVotingRecord(optionalRecord) {
  if (!optionalRecord.isSome) {
    return null;
  }

  const record = optionalRecord.unwrap();
  const isAye = record.isAye;
  const votes = isAye ? record.asAye.toNumber() : record.asNay.toNumber();
  return {
    isAye,
    votes,
  };
}

async function query(api, pallet, targetPollIndex) {
  const voting = await api.query[pallet].voting.entries(targetPollIndex);

  const normalized = [];
  for (const [storageKey, votingOf] of voting) {
    const { pollIndex, address } = extractPollIndexAndAddress(storageKey);
    if (pollIndex !== targetPollIndex) {
      continue;
    }

    const vote = normalizeVotingRecord(votingOf);
    if (vote) {
      normalized.push({
        pollIndex,
        address,
        ...vote,
      });
    }
  }

  return normalized;
}

export const normalizeFellowshipVotes = (votes) => {
  return votes.map((vote) => ({
    ...vote,
    pollIndex: vote.referendumIndex,
    address: vote.account,
  }));
};

async function fetchFellowshipVotesFromServer(pollIndex, signal) {
  const { result, error } = await backendApi.fetch(
    `fellowship/referenda/${pollIndex}/votes`,
    {},
    { signal },
  );
  if (error || !Array.isArray(result)) {
    throw error ?? new Error("Missing Fellowship votes");
  }
  return normalizeFellowshipVotes(result);
}

function groupVotes(votes) {
  const [allAye, allNay] = partition(votes, (vote) => vote.isAye);
  return { allAye, allNay };
}

export default function useFellowshipVotes(pollIndex) {
  const conditionalApi = useConditionalContextApi();
  const apiError = useConditionalContextApiError();
  const pallet = useRankedCollectivePallet();
  const final = useIsReferendumFinalState();
  const indexed = Boolean(final && pallet === "fellowshipCollective");
  // A historical API may become available after the server read has started.
  const api = indexed ? null : conditionalApi;
  const load = useCallback(
    async (signal) => {
      // Skip a discarded effect during Strict Mode's initial replay.
      await Promise.resolve();
      if (signal.aborted) return;
      return indexed
        ? fetchFellowshipVotesFromServer(pollIndex, signal)
        : query(api, pallet, pollIndex);
    },
    [api, pollIndex, indexed, pallet],
  );
  const ready = pollIndex != null && (indexed || api);
  const result = useAsyncQuery(ready ? load : null, groupVotes);
  const failed = Boolean(result?.failed || (!indexed && !api && apiError));
  const isLoading = pollIndex != null && !failed && !result;
  const votes = result?.value ?? emptyFellowshipVotes;
  return useMemo(
    () => ({ votes, isLoading, failed }),
    [votes, isLoading, failed],
  );
}
