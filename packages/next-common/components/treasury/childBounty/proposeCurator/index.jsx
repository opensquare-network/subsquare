import React from "react";
import useProposeCuratorPopup from "./useProposeCurator";
import PrimaryButton from "next-common/lib/button/primary";
import { useOnchainData } from "next-common/context/post";
import Tooltip from "next-common/components/tooltip";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { isSameAddress } from "next-common/utils";
import { useBountyStatus } from "../../bounty/useBountyStatus";

function isParentBountyCurator(status = {}, address) {
  const { curator } = status?.value ?? {};
  if (curator && isSameAddress(curator, address)) {
    return true;
  }
  return false;
}

export default function ProposeCurator() {
  const address = useRealAddress();
  const { showPopupFn, component: ProposeCuratorPopup } =
    useProposeCuratorPopup();
  const { parentBountyId } = useOnchainData();
  const status = useBountyStatus(parentBountyId);

  if (!address) {
    return null;
  }

  const isDisabled = !isParentBountyCurator(status, address);
  const disabledTooltip =
    status && isDisabled
      ? "Only parent bounty curator can propose a curator"
      : "";

  return (
    <>
      <Tooltip content={disabledTooltip}>
        <PrimaryButton
          className="w-full"
          onClick={() => showPopupFn()}
          disabled={isDisabled}
        >
          Propose Curator
        </PrimaryButton>
      </Tooltip>
      {ProposeCuratorPopup}
    </>
  );
}
