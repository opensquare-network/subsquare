import { useSignerProposer } from "next-common/hooks/fellowship/useFellowshipProposer";
import ReferendaOptionsField from "next-common/components/popup/fields/referendaOptionsField";
import { useState } from "react";

export function useReferendaOptionsField(decisionDepositValue, trackId) {
  const { enabled, canVote } = useSignerProposer(trackId);
  const showVote = !enabled || canVote;
  const [checkDecisionDeposit, setCheckDecisionDeposit] = useState(true);
  const [checkVoteAye, setCheckVoteAye] = useState(true);

  return {
    value: {
      checkDecisionDeposit,
      checkVoteAye: showVote && checkVoteAye,
    },
    component: (
      <ReferendaOptionsField
        decisionDepositValue={decisionDepositValue}
        checkDecisionDeposit={checkDecisionDeposit}
        onCheckDecisionDeposit={() => {
          setCheckDecisionDeposit(!checkDecisionDeposit);
        }}
        showVote={showVote}
        checkVoteAye={checkVoteAye}
        onCheckVoteAye={() => {
          setCheckVoteAye(!checkVoteAye);
        }}
      />
    ),
  };
}
