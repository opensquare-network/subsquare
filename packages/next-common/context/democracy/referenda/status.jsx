import React, { createContext, useContext, useMemo } from "react";
import { usePost } from "next-common/context/post";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import {
  getDemocracyVoteInfo,
  getIndexedReferendumStatus,
} from "next-common/utils/democracy/referendum";
import { getDemocracyReferendumIndex } from "next-common/utils/democracy/referendum/detailConfig";
import useLiveStatus from "next-common/hooks/democracy/referendum/useLiveStatus";
import useDemocracyVotes from "next-common/hooks/democracy/referendum/useDemocracyVotes";
import useElectorate from "next-common/hooks/democracy/referendum/useElectorate";
import useSubscribeDemocracyReferendum from "next-common/hooks/democracy/referendum/useSubscribeDemocracyReferendum";

import { DemocracyVotesContext } from "./votesContext";

const StatusContext = createContext(null);

export function DemocracyReferendumStatusProvider({ children }) {
  const post = usePost();
  const data = post.onchainData;
  const index = getDemocracyReferendumIndex(post);
  const api = useConditionalContextApi();
  const indexed = useMemo(() => getDemocracyVoteInfo(data), [data]);
  const live = useLiveStatus(api, index, indexed.voteFinished);
  const voteFinished = indexed.voteFinished || !!live?.finished;
  const status = useMemo(
    () => live?.ongoing ?? getIndexedReferendumStatus(data),
    [live, data],
  );
  // Keep refreshing the post until the scanner has recorded the chain result.
  useSubscribeDemocracyReferendum(index, indexed);
  const votes = useDemocracyVotes({
    api,
    index,
    finished: voteFinished,
    ongoing: live?.ongoing,
    indexedFinished: indexed.voteFinished,
  });
  const { electorate, loadingElectorate } = useElectorate(
    api,
    voteFinished,
    status.tally?.electorate,
  );
  const value = {
    index,
    status,
    electorate,
    loadingElectorate,
    voteFinished,
    voteFinishedHeight: indexed.voteFinishedHeight ?? live?.finished?.end,
    approved: indexed.approved ?? live?.finished?.approved,
    awaitingExecution: indexed.awaitingExecution,
  };
  return (
    <StatusContext.Provider value={value}>
      <DemocracyVotesContext.Provider value={votes}>
        {children}
      </DemocracyVotesContext.Provider>
    </StatusContext.Provider>
  );
}

export default function useDemocracyReferendum() {
  return useContext(StatusContext);
}
