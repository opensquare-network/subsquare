import { RightBarWrapper } from "next-common/components/layout/sidebar/rightBarWrapper";
import { useOnchainData } from "next-common/context/post";
import BountySidebarBalance from "next-common/components/treasury/bounty/balance";
import BountySidebarCurator from "next-common/components/treasury/bounty/curator";
import BountyClaim from "next-common/components/treasury/bounty/claim";
import NewChildBountyButton from "next-common/components/treasury/bounty/newChildBountyButton";
import BountyProposeCuratorButton from "next-common/components/treasury/bounty/proposeCurator/button";
import BountyAcceptCuratorButton from "next-common/components/treasury/bounty/acceptCurator/button";
import BountySidebarActionTip from "next-common/components/treasury/common/bountySidebarActionTip";
import { useBountyStatus } from "next-common/components/treasury/bounty/useBountyStatus";

function BountySidebar() {
  const { address, bountyIndex } = useOnchainData();
  const status = useBountyStatus(bountyIndex);
  if (!address || !status) {
    return null;
  }

  const showActionTip = ["CuratorProposed", "PendingPayout", "Active"].includes(
    status?.type,
  );

  return (
    <RightBarWrapper>
      <BountySidebarBalance />
      <BountyProposeCuratorButton />
      <BountyClaim />
      <BountySidebarCurator />
      <BountyAcceptCuratorButton status={status} params={[bountyIndex]} />
      <NewChildBountyButton />
      {showActionTip && <BountySidebarActionTip className="!mt-4" />}
    </RightBarWrapper>
  );
}

export default BountySidebar;
