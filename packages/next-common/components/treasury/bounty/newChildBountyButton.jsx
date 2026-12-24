import BigNumber from "bignumber.js";
import { useOnchainData } from "next-common/context/post";
import PrimaryButton from "next-common/lib/button/primary";
import { useState } from "react";
import NewChildBountyPopup from "./newChildBountyPopup";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import Tooltip from "next-common/components/tooltip";
import { isSameAddress } from "next-common/utils";
import useBestBountyStorage, {
  useMaxActiveChildBountyCount,
} from "next-common/hooks/treasury/bounty/useBestBountyStorage";
import { useBountyStatus } from "./useBountyStatus";

export default function NewChildBountyButton() {
  const address = useRealAddress();
  const [showPopup, setShowPopup] = useState(false);
  const onChain = useOnchainData();

  const { bountyIndex } = onChain;
  const status = useBountyStatus(bountyIndex);
  const childBountiesCount = useBestBountyStorage(
    "ChildBounties",
    "ParentChildBounties",
    bountyIndex,
  );
  const maxActiveChildBountyCount = useMaxActiveChildBountyCount(
    "ChildBounties",
    bountyIndex,
  );

  // New bounty button is only available when the bounty is active
  if (status?.type !== "Active") {
    return null;
  }

  const curator = status?.value?.curator;

  let disabled = false;
  let disabledTooltip = "";

  const isCurator = isSameAddress(curator, address);

  if (!isCurator) {
    disabled = true;
    disabledTooltip = "Only curators can create a child bounty";
  } else if (childBountiesCount == null || maxActiveChildBountyCount == null) {
    disabled = true;
    disabledTooltip = "Loading child bounty limit";
  } else if (new BigNumber(childBountiesCount).gte(maxActiveChildBountyCount)) {
    disabled = true;
    disabledTooltip = `This bounty has ${childBountiesCount} active child bounties which reach the max limit`;
  }

  return (
    <>
      <Tooltip content={disabledTooltip}>
        <PrimaryButton
          className="w-full"
          disabled={disabled}
          onClick={() => setShowPopup(true)}
        >
          New Child Bounty
        </PrimaryButton>
      </Tooltip>
      {showPopup && (
        <NewChildBountyPopup
          bountyIndex={bountyIndex}
          onClose={() => setShowPopup(false)}
        />
      )}
    </>
  );
}
