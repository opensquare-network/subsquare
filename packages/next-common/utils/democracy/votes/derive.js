import { sortVotes } from "./passed/common";
import { getNestedVotes } from "next-common/utils/gov2/votes/derive";

export function normalizeVotes(votes) {
  return sortVotes(
    votes.flatMap((vote) => {
      if (!vote.isSplit) return [vote];
      const common = {
        account: vote.account,
        isDelegating: false,
        isSplit: true,
        conviction: 0,
      };
      return [
        {
          ...common,
          balance: vote.ayeBalance,
          aye: true,
          votes: vote.ayeVotes,
        },
        {
          ...common,
          balance: vote.nayBalance,
          aye: false,
          votes: vote.nayVotes,
        },
      ];
    }),
  );
}

export function deriveVotes(allVotes) {
  const votes = allVotes ?? [];
  return {
    allVotes,
    flatVotes: {
      allAye: votes.filter((vote) => vote.aye),
      allNay: votes.filter((vote) => !vote.aye),
    },
    nestedVotes: getNestedVotes(votes),
  };
}
