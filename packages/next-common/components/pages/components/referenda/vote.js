import { memo, useState } from "react";
import styled from "styled-components";
import Loading from "next-common/components/loading";
import { SecondaryCardDetail } from "next-common/components/styled/containers/secondaryCard";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";
import SubLink from "next-common/components/styled/subLink";
import VoteBar from "next-common/components/referenda/voteBar";
import TallyInfo from "next-common/components/referenda/tally/info";
import MyVote from "./myVote";
import PrimaryButton from "next-common/lib/button/primary";
import useIsDemocracyPassing from "next-common/context/post/democracy/referendum/passing";
import { useChainSettings } from "next-common/context/chain";
import Calls from "./voteCalls";
import { RightBarWrapper } from "next-common/components/layout/sidebar/rightBarWrapper";
import WithAddress from "next-common/components/common/withAddress";
import { VoteSuccessfulProvider } from "next-common/components/vote";
import VoteSuccessfulPopup from "next-common/components/pages/components/gov2/votePopup/voteSuccessful";
import dynamicPopup from "next-common/lib/dynamic/popup";

const NestedVotesPopup = dynamicPopup(() =>
  import("next-common/components/democracy/nestedVotesPopup"),
);

const VotePopup = dynamicPopup(() =>
  import("next-common/components/pages/components/referenda/popup"),
);

const FlattenedVotesPopup = dynamicPopup(() =>
  import("next-common/components/democracy/flattenedVotesPopup"),
);

const Title = styled(TitleContainer)`
  margin-bottom: 16px;
`;

const Status = styled.div`
  margin-top: 8px !important;
  width: 100%;
  line-height: 38px;
  border-width: 0;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 700;
  cursor: default;
  text-align: center;
`;

const PassStatus = styled(Status)`
  color: var(--green500);
  background: var(--green100);
`;

const RejectStatus = styled(Status)`
  color: var(--red500);
  background: var(--red100);
`;

function Vote() {
  const [showVote, setShowVote] = useState(false);
  const [showFlattenedVotesList, setShowFlattenedVotesList] = useState(false);
  const [showNestedVotesList, setShowNestedVotesList] = useState(false);
  const {
    index: referendumIndex,
    status: { tally, threshold },
    approved,
    voteFinished,
    electorate,
    loadingElectorate,
  } = useDemocracyReferendum();
  const isPassing = useIsDemocracyPassing();
  const { useVoteCall, hideActionButtons } = useChainSettings();

  const canVote =
    !voteFinished && !hideActionButtons && referendumIndex != null;

  return (
    <RightBarWrapper>
      <SecondaryCardDetail>
        <Title className="!px-0">
          <span>Votes</span>
          <div>{loadingElectorate ? <Loading size={16} /> : null}</div>
        </Title>

        <VoteBar tally={tally} electorate={electorate} threshold={threshold} />
        <TallyInfo tally={tally} />

        {voteFinished && approved === true && <PassStatus>Passed</PassStatus>}
        {voteFinished && approved === false && (
          <RejectStatus>Failed</RejectStatus>
        )}
        {isPassing != null &&
          (isPassing ? (
            <PassStatus>Passing</PassStatus>
          ) : (
            <RejectStatus>Failing</RejectStatus>
          ))}

        <div className="flex items-center justify-between mt-4">
          <div className="text12Medium text-textPrimary">Votes</div>
          <div className="flex items-center gap-x-3">
            <SubLink onClick={() => setShowNestedVotesList(true)}>
              Nested
            </SubLink>
            <SubLink onClick={() => setShowFlattenedVotesList(true)}>
              Flattened
            </SubLink>
            {useVoteCall && <Calls />}
          </div>
        </div>
      </SecondaryCardDetail>

      <WithAddress>
        <MyVote />
      </WithAddress>

      {canVote && (
        <PrimaryButton
          onClick={() => {
            setShowVote(true);
          }}
        >
          Vote
        </PrimaryButton>
      )}

      <VoteSuccessfulProvider VoteSuccessfulPopup={VoteSuccessfulPopup}>
        {canVote && showVote && (
          <VotePopup
            onClose={() => setShowVote(false)}
            referendumIndex={referendumIndex}
          />
        )}
      </VoteSuccessfulProvider>
      {showFlattenedVotesList && (
        <FlattenedVotesPopup setShowVoteList={setShowFlattenedVotesList} />
      )}
      {showNestedVotesList && (
        <NestedVotesPopup setShowVoteList={setShowNestedVotesList} />
      )}
    </RightBarWrapper>
  );
}

export default memo(Vote);
