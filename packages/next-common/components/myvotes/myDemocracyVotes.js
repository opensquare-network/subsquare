import VotingError from "./democracy/votingError";
import { useSelector } from "react-redux";
import DemocracySummary from "./summary/democracySummary";
import useSubMyDemocracyVoting from "./democracy/useSubMyDemocracyVoting";
import {
  isMyDemocracyDelegatingSelector,
  democracyVotingStatusSelector,
  myDemocracyVotingSelector,
} from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import MyDelegatedVotes from "./democracy/delegatedVotes";
import MyDemocracyVotesList from "./democracy/votes";

export default function MyDemocracyVotes() {
  const retry = useSubMyDemocracyVoting();
  const status = useSelector(democracyVotingStatusSelector);
  const voting = useSelector(myDemocracyVotingSelector);
  const isDelegating = useSelector(isMyDemocracyDelegatingSelector);

  if (
    !voting &&
    (status === "subscriptionFailed" || status === "detailsFailed")
  )
    return <VotingError retry={retry} />;
  return (
    <div className="flex flex-col gap-[16px]">
      <VotingError retry={retry} />
      <DemocracySummary />
      {isDelegating ? <MyDelegatedVotes /> : <MyDemocracyVotesList />}
    </div>
  );
}
