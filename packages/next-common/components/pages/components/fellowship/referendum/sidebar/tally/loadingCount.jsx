import React from "react";
import VotesCount from "next-common/components/democracy/referendum/votesCount";
import { useFellowshipVotesContext } from "next-common/context/collectives/fellowshipVotesContext";
import { Header } from "next-common/components/referenda/tally/styled";

export default function LoadingCount({ count, children }) {
  const { isLoading, failed } = useFellowshipVotesContext();

  return (
    <Header>
      {children}
      {!isLoading && !failed ? <VotesCount>{count}</VotesCount> : null}
    </Header>
  );
}
