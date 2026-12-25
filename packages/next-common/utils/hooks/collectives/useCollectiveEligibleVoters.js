import { useCallback } from "react";
import { orderBy } from "lodash-es";
import { normalizeRankedCollectiveEntries } from "next-common/utils/rankedCollective/normalize";
import useRankedCollectiveMinRank from "next-common/hooks/collectives/useRankedCollectiveMinRank";
import { encodeAddress } from "@polkadot/util-crypto";
import { useFellowshipVotesContext } from "next-common/context/collectives/fellowshipVotesContext";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useRankedCollectivePallet } from "next-common/context/collectives/collectives";

function getMemberVotes(rank, minRank) {
  if (rank < minRank) {
    throw new Error(`Rank ${rank} is too low, and minimum rank is ${minRank}`);
  }
  const excess = rank - minRank;
  const v = excess + 1;
  return Math.floor((v * (v + 1)) / 2);
}

function groupMembers(entries, minRank, { allAye, allNay }) {
  const members = normalizeRankedCollectiveEntries(entries).filter(
    (member) => member.rank >= minRank,
  );
  const byAddress = new Map();
  for (const vote of [...allAye, ...allNay]) {
    const address = encodeAddress(vote.address);
    if (!byAddress.has(address)) byAddress.set(address, vote);
  }
  const votedMembers = [];
  const unVotedMembers = [];
  for (const member of orderBy(members, ["rank"], ["desc"])) {
    const vote = byAddress.get(encodeAddress(member.address));
    if (vote) {
      votedMembers.push({ ...member, votes: vote.votes, isAye: vote.isAye });
    } else {
      unVotedMembers.push({
        ...member,
        votes: getMemberVotes(member.rank, minRank),
      });
    }
  }
  return { votedMembers, unVotedMembers };
}

export default function useCollectiveEligibleVoters() {
  const api = useConditionalContextApi();
  const pallet = useRankedCollectivePallet();
  const apiError = useConditionalContextApiError();
  const minRank = useRankedCollectiveMinRank();
  const { votes, isLoading, failed } = useFellowshipVotesContext();
  const load = useCallback(
    async (signal) => {
      await Promise.resolve();
      if (signal.aborted) return;
      return api.query[pallet].members.entries();
    },
    [api, pallet],
  );
  const normalize = useCallback(
    (entries) => groupMembers(entries, minRank, votes),
    [minRank, votes],
  );
  const result = useAsyncQuery(
    api && !isLoading && !failed ? load : null,
    normalize,
  );
  const unavailable = Boolean(failed || apiError || result?.failed);

  return {
    votedMembers: result?.value?.votedMembers ?? [],
    unVotedMembers: result?.value?.unVotedMembers ?? [],
    isLoading: !unavailable && !result,
    failed: unavailable,
  };
}
