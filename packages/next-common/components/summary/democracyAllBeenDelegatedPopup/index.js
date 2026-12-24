import React from "react";
import AllBeenDelegatedPopupTabList from "./tab";
import styled from "styled-components";
import BaseVotesPopup from "next-common/components/popup/baseVotesPopup";
import DelegatorRefresh from "next-common/components/delegation/delegatorRefresh";

const StyledPopup = styled(BaseVotesPopup)`
  width: 610px;
`;

export default function AllBeenDelegatedPopup({
  beenDelegatedList,
  refresh,
  setShow = () => {},
}) {
  return (
    <StyledPopup
      title="Been Delegated"
      extra={<DelegatorRefresh refresh={refresh} />}
      onClose={() => setShow(false)}
    >
      <AllBeenDelegatedPopupTabList beenDelegatedList={beenDelegatedList} />
    </StyledPopup>
  );
}
