import { useReferendaVotes } from "next-common/context/referenda/votes";
import VotesCount from "next-common/components/democracy/referendum/votesCount";
import { Header } from "next-common/components/referenda/tally/styled";

export default function LoadingCount({ count, children }) {
  const { allVotes } = useReferendaVotes();

  return (
    <Header>
      {children}
      {allVotes != null && <VotesCount>{count}</VotesCount>}
    </Header>
  );
}
