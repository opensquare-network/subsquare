import React, { useEffect, useState } from "react";
import useProposeCuratorPopup from "./useProposeCurator";
import PrimaryButton from "next-common/lib/button/primary";
import { useOnchainData } from "next-common/context/post";
import Tooltip from "next-common/components/tooltip";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { isSameAddress } from "next-common/utils";
import { useContextPapiApi } from "next-common/context/papi";

function useSubParentBountyData(bountyIndex) {
  const papi = useContextPapiApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!papi || bountyIndex == null) {
      return;
    }

    setLoading(true);
    const sub = papi.query.Bounties.Bounties.watchValue(bountyIndex).subscribe(
      ({ value }) => {
        setData(value ?? null);
        setLoading(false);
      },
    );

    return () => {
      sub?.unsubscribe?.();
    };
  }, [papi, bountyIndex]);

  return {
    status: data?.status,
    loading,
  };
}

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
  const { status, loading } = useSubParentBountyData(parentBountyId);

  if (!address) {
    return null;
  }

  const isDisabled = loading || !isParentBountyCurator(status, address);
  const disabledTooltip =
    !loading && isDisabled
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
