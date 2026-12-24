import { gov2Delegators } from "next-common/utils/gov2/gov2ReferendumVote";
import useDelegatorList from "next-common/hooks/useDelegatorList";
import { useTrackDelegations } from "next-common/utils/hooks/referenda/useTrackDelegations";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import React from "react";
import styled from "styled-components";
import BeenDelegatedInfo from "next-common/components/summary/democracyBeenDelegated/beenDelegatedInfo";
import BeenDelegatedListButton from "next-common/components/summary/democracyBeenDelegated/beenDelegatedListButton";
import { isNil } from "lodash-es";
import { useContextApi } from "next-common/context/api";

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

export default function BeenDelegated({ trackId }) {
  const api = useContextApi();
  const realAddress = useRealAddress();
  const { delegations } = useTrackDelegations(trackId, realAddress);
  const { beenDelegatedList, refresh } = useDelegatorList(
    gov2Delegators,
    api,
    isNil(trackId) ? null : realAddress,
    delegations,
    trackId,
  );

  if (!delegations || beenDelegatedList?.length === 0) {
    return null;
  }

  return (
    <Wrapper>
      <BeenDelegatedInfo
        delegations={delegations}
        addressesCount={beenDelegatedList?.length}
      />
      <BeenDelegatedListButton
        refresh={refresh}
        delegations={delegations}
        beenDelegatedList={beenDelegatedList}
      />
    </Wrapper>
  );
}
