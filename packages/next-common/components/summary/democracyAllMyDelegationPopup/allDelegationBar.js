import { useRefreshMyDelegations } from "next-common/utils/hooks/referenda/useFetchMyReferendaDelegations/query";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import React, { useMemo, useState } from "react";
import styled from "styled-components";
import HStack from "next-common/components/styled/hStack";
import GreyInfoPanel from "../styled/greyInfoPanel";
import Tooltip from "next-common/components/tooltip";
import RemoveButton from "next-common/components/removeButton";
import dynamicPopup from "next-common/lib/dynamic/popup";

const UndelegateAllPopup = dynamicPopup(() =>
  import("../delegation/undelegateAllPopup"),
);

const Count = styled.span`
  color: var(--textSecondary);
`;

export default function AllDelegationsBar({ delegations }) {
  const refresh = useRefreshMyDelegations();
  const address = useRealAddress();
  const [ownerAddress, setOwnerAddress] = useState(null);

  const trackIds = useMemo(() => {
    return (delegations || []).map((item) => item.trackId);
  }, [delegations]);

  return (
    <>
      <HStack space={8}>
        <GreyInfoPanel>
          My delegation <Count>{delegations?.length || 0}</Count>
        </GreyInfoPanel>

        <Tooltip content="Remove all">
          <div>
            <RemoveButton
              disabled={!delegations?.length || !address}
              onClick={() => setOwnerAddress(address)}
            />
          </div>
        </Tooltip>
      </HStack>
      {ownerAddress && ownerAddress === address && (
        <UndelegateAllPopup
          ownerAddress={ownerAddress}
          trackIds={trackIds}
          onClose={() => setOwnerAddress(null)}
          onInBlock={refresh}
        />
      )}
    </>
  );
}
