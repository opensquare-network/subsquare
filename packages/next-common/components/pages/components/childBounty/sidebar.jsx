import React from "react";
import ChildBountyClaim, {
  ChildBountyClaimed,
} from "next-common/components/treasury/childBounty/claim";
import ChildBountyMeta from "next-common/components/treasury/childBounty/metadata";
import { RightBarWrapper } from "next-common/components/layout/sidebar/rightBarWrapper";
import { useOnchainData } from "next-common/context/post";
import ChildBountySidebarBalance from "next-common/components/treasury/childBounty/balance";
import ProposeCurator from "next-common/components/treasury/childBounty/proposeCurator";
import BountyAcceptCuratorButton from "next-common/components/treasury/bounty/acceptCurator/button";
import BountySidebarActionTip from "next-common/components/treasury/common/bountySidebarActionTip";
import { useChildBountyStatus } from "next-common/components/treasury/childBounty/useChildBountyStatus";
import useIsChildBountyFinished from "next-common/hooks/treasury/bounty/useIsChildBountyFinished";

function ActiveChildBounty() {
  const { parentBountyId, index } = useOnchainData();
  const status = useChildBountyStatus(parentBountyId, index);
  const showActionTip = ["CuratorProposed", "PendingPayout", "Added"].includes(
    status?.type,
  );

  return (
    <>
      {status?.type === "Added" && <ProposeCurator />}
      {status?.type === "CuratorProposed" && (
        <BountyAcceptCuratorButton
          status={status}
          pallet="ChildBounties"
          params={[parentBountyId, index]}
        />
      )}
      <ChildBountyMeta status={status} />
      <ChildBountyClaim status={status} />
      {showActionTip && <BountySidebarActionTip className="!mt-4" />}
    </>
  );
}

export default function ChildBountySidebar() {
  const finished = useIsChildBountyFinished();
  return (
    <RightBarWrapper>
      <ChildBountySidebarBalance />
      {finished ? (
        <>
          <ChildBountyMeta />
          <ChildBountyClaimed />
        </>
      ) : (
        <ActiveChildBounty />
      )}
    </RightBarWrapper>
  );
}
