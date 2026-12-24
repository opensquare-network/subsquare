import React, { useMemo } from "react";
import styled from "styled-components";
import BaseVotesPopup from "next-common/components/popup/baseVotesPopup";
import DelegatorRefresh from "next-common/components/delegation/delegatorRefresh";
import { useTrackDelegations } from "next-common/utils/hooks/referenda/useTrackDelegations";
import DelegationList from "next-common/components/summary/democracyBeenDelegated/beenDelegatedListPopup/delegationList";
import DelegationSummary from "next-common/components/summary/democracyBeenDelegated/beenDelegatedListPopup/delegationSummary";
import useProfileAddress from "../../useProfileAddress";
import { usePathname } from "next/navigation";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

const StyledPopup = styled(BaseVotesPopup)`
  width: 640px;
`;

function TrackBeenDelegatedPopupList({
  loading = false,
  trackBeenDelegatedList,
  track,
}) {
  const pathname = usePathname();
  const isMyDelegationPage = pathname.startsWith("/delegation/mine");
  const profileAddress = useProfileAddress();
  const myAddress = useRealAddress();
  const realAddress = isMyDelegationPage ? myAddress : profileAddress;
  const { delegations, isLoading } = useTrackDelegations(track, realAddress);

  return (
    <>
      <DelegationSummary
        isLoading={isLoading}
        delegations={delegations}
        beenDelegatedList={trackBeenDelegatedList || []}
      />
      <DelegationList loading={loading} items={trackBeenDelegatedList} />
    </>
  );
}

export default function BeenDelegatedPopup({
  refresh,
  track,
  beenDelegatedList,
  setShow,
}) {
  const trackBeenDelegatedList = useMemo(() => {
    const beenDelegated = beenDelegatedList?.find((item) => {
      return item.track?.id === track;
    });
    return beenDelegated?.beenDelegated;
  }, [track, beenDelegatedList]);

  return (
    <StyledPopup
      title="Been Delegated"
      extra={<DelegatorRefresh refresh={refresh} />}
      onClose={() => setShow(false)}
    >
      <TrackBeenDelegatedPopupList
        track={track}
        beenDelegatedList={beenDelegatedList}
        trackBeenDelegatedList={trackBeenDelegatedList}
      />
    </StyledPopup>
  );
}
