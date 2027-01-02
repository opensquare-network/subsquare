import useRealAddress from "next-common/utils/hooks/useRealAddress";
import Tooltip from "next-common/components/tooltip";
import { useState } from "react";
import dynamicPopup from "next-common/lib/dynamic/popup";
import {
  proposerRequired,
  useFellowshipProposer,
} from "next-common/hooks/fellowship/useFellowshipProposer";
import { CollectivesRetainTracks } from "next-common/components/fellowship/core/members/actions/approve/constants";
import useRelatedRetentionReferenda from "next-common/hooks/fellowship/useRelatedRetentionReferenda";

const ApproveFellowshipMemberPopup = dynamicPopup(() => import("./popup"));

export function useShouldShowApproveButton(member) {
  if (member.rank <= 0) {
    // no approve action for candidates
    return false;
  }
  if (!CollectivesRetainTracks[member?.rank]) {
    // only show when we have the corresponding track
    return false;
  }
  return true;
}

export function useCanApprove(member) {
  const address = useRealAddress();
  const { address: memberAddress } = member;
  const { relatedReferenda } = useRelatedRetentionReferenda(memberAddress);

  const { canSubmit } = useFellowshipProposer(address);
  const referendaNotCreated = relatedReferenda.length === 0;
  const canApprove = canSubmit && referendaNotCreated;

  let reason = "";
  if (!canSubmit) {
    reason = proposerRequired;
  } else if (!referendaNotCreated) {
    reason = "There are retention referenda for this member on going";
  }

  return {
    canApprove,
    reason,
  };
}

export function CoreFellowshipApproveButton({ member, onClick }) {
  const { canApprove, reason } = useCanApprove(member);

  if (!canApprove) {
    return (
      <Tooltip content={reason}>
        <span className="text14Medium text-textDisabled">Approve</span>
      </Tooltip>
    );
  }

  return (
    <span
      className="text14Medium text-theme500 cursor-pointer"
      onClick={onClick}
    >
      Approve
    </span>
  );
}

export default function CoreFellowshipApprove({ member }) {
  const [showApprovePopup, setShowApprovePopup] = useState(false);
  const shouldShowButton = useShouldShowApproveButton(member);
  if (!shouldShowButton) {
    return null;
  }

  return (
    <>
      <CoreFellowshipApproveButton
        member={member}
        onClick={() => setShowApprovePopup(true)}
      />
      {showApprovePopup && (
        <ApproveFellowshipMemberPopup
          member={member}
          onClose={() => setShowApprovePopup(false)}
        />
      )}
    </>
  );
}
