import { find } from "lodash-es";
import { useChain } from "next-common/context/chain";
import { usePost } from "next-common/context/post";
import { useReferendumVotingFinishIndexer } from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { useReferendaVotes } from "next-common/context/referenda/votes";
import { getDvCandidates } from "next-common/utils/dv";
import { useMemo } from "react";

export function useDecentralizedVoicesVotes() {
  const { allNestedVotes } = useReferendaVotes();
  const chain = useChain();
  const post = usePost();
  const finishIndexer = useReferendumVotingFinishIndexer();

  return useMemo(() => {
    const candidates = getDvCandidates(chain, post.track, finishIndexer);

    return candidates.map(({ address, role }) => {
      const vote = find(allNestedVotes, { account: address });

      return {
        account: address,
        ...vote,
        role,
      };
    });
  }, [allNestedVotes, chain, post.track, finishIndexer]);
}
