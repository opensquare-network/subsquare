import ReferendaSummary from "./summary/referendaSummary";
import useFetchMyReferendaVoting from "./referenda/useFetchMyReferendaVoting";
import useSubClassLocks from "./referenda/useSubClassLocks";
import MyReferendaVotes from "./referenda/votes";

export default function MyOpenGovVotes() {
  const retryVotes = useFetchMyReferendaVoting();
  const retryLocks = useSubClassLocks();

  return (
    <div className="flex flex-col gap-[16px]">
      <ReferendaSummary retryVotes={retryVotes} retryLocks={retryLocks} />
      <MyReferendaVotes />
    </div>
  );
}
