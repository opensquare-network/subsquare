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

export async function query(api, targetPollIndex) {
  const voting = await api.query.fellowshipCollective.voting.entries();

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

export const fetchFellowshipVotesFromServer = async (pollIndex) => {
  const { result, error } = await backendApi.fetch(
    `fellowship/referenda/${pollIndex}/votes`,
  );
  if (error || !Array.isArray(result)) {
    throw error ?? new Error("Missing Fellowship votes");
  }
  return normalizeFellowshipVotes(result);
};

export const queryFellowshipVotesOnServerOrChain = async (
  api,
  pollIndex,
  isReferendumFinalState,
) => {
  if (isReferendumFinalState) {
    return await fetchFellowshipVotesFromServer(pollIndex);
  }
  if (!api) {
    return null;
  }
  return await query(api, pollIndex);
};

function groupVotes(votes) {
  const [allAye, allNay] = partition(votes, (vote) => vote.isAye);
  return { allAye, allNay };
}

export default function useFellowshipVotes(pollIndex) {
  const conditionalApi = useConditionalContextApi();
  const apiError = useConditionalContextApiError();
  const final = Boolean(useIsReferendumFinalState());
  // A historical API may become available after the server read has started.
  const api = final ? null : conditionalApi;
  const load = useCallback(
    async (signal) => {
      // Skip a discarded effect during Strict Mode's initial replay.
      await Promise.resolve();
      if (signal.aborted) return;
      return queryFellowshipVotesOnServerOrChain(api, pollIndex, final);
    },
    [api, pollIndex, final],
  );
  const ready = pollIndex != null && (final || api);
  const result = useAsyncQuery(ready ? load : null, groupVotes);
  const failed = Boolean(result?.failed || (!final && !api && apiError));
  const isLoading = pollIndex != null && !failed && !result;
  const votes = result?.value ?? emptyFellowshipVotes;
  return useMemo(
    () => ({ votes, isLoading, failed }),
    [votes, isLoading, failed],
  );
}
