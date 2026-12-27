import { useRefreshMyDelegations } from "next-common/utils/hooks/referenda/useFetchMyReferendaDelegations/query";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import React, { useState } from "react";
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
  const [dialog, setDialog] = useState(null);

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
              onClick={() =>
                setDialog({
                  ownerAddress: address,
                  trackIds: delegations.map((item) => item.trackId),
                })
              }
            />
          </div>
        </Tooltip>
      </HStack>
      {dialog && dialog.ownerAddress === address && (
        <UndelegateAllPopup
          ownerAddress={dialog.ownerAddress}
          trackIds={dialog.trackIds}
          onClose={() => setDialog(null)}
          onInBlock={refresh}
        />
      )}
    </>
  );
}
