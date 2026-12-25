import { useCallback } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { backendApi } from "next-common/services/nextApi";
import { emptyVotes } from "next-common/utils/democracy/votes/passed/common";

function splitVote(call, balance) {
  return { ...call, vote: { balance, vote: { conviction: 0 } } };
}

function classifyVoteCalls(calls) {
  const allAye = [];
  const allNay = [];
  for (const call of calls) {
    if (call.isStandard) {
      const votes = call.vote.vote.isAye ? allAye : allNay;
      votes.push(call);
    } else if (call.isSplit) {
      allAye.push(splitVote(call, call.vote.aye));
      allNay.push(splitVote(call, call.vote.nay));
    }
  }
  return { allAye, allNay };
}

export default function useDemocracyFetchVoteCalls(referendumIndex) {
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(
        `democracy/referendums/${referendumIndex}/vote-calls`,
        {},
        { signal },
      );
      if (error || !Array.isArray(result)) {
        throw error ?? new Error("Invalid vote calls response");
      }
      return result;
    },
    [referendumIndex],
  );
  const enabled = referendumIndex != null;
  const query = useAsyncQuery(enabled ? load : null, classifyVoteCalls);

  return {
    ...(query?.value ?? emptyVotes),
    isLoading: enabled && !query,
    failed: query?.failed ?? false,
  };
}
