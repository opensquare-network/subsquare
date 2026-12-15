import VoteBar from "next-common/components/referenda/voteBar";
import useReferendumStatus from "./useReferendumStatus";
import useMaybeFetchElectorate from "./useMaybeFetchElectorate";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import {
  getDemocracyVoteInfo,
  getIndexedReferendumStatus,
} from "next-common/utils/democracy/referendum";

function TimelineOngoingReferendumVoteImpl({ referendum }) {
  const referendumStatus = useReferendumStatus(referendum);
  const electorate = useMaybeFetchElectorate(referendumStatus);

  return (
    <VoteBar
      thin={true}
      tally={referendumStatus?.tally}
      electorate={electorate}
      threshold={referendumStatus?.threshold}
    />
  );
}

function TimelineEndedReferendumVoteImpl({ referendum }) {
  const referendumStatus = getIndexedReferendumStatus(referendum);
  const electorate = referendumStatus?.tally?.electorate;

  return (
    <VoteBar
      thin={true}
      tally={referendumStatus?.tally}
      electorate={electorate}
      threshold={referendumStatus?.threshold}
    />
  );
}

export default function TimelineReferendumVote({ referendum }) {
  const { voteFinished, voteFinishedIndexer } =
    getDemocracyVoteInfo(referendum);

  if (voteFinished) {
    return <TimelineEndedReferendumVoteImpl referendum={referendum} />;
  }

  return (
    <MigrationConditionalApiProvider indexer={voteFinishedIndexer}>
      <TimelineOngoingReferendumVoteImpl referendum={referendum} />
    </MigrationConditionalApiProvider>
  );
}
