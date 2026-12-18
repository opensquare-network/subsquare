import Popup, { PopupSize } from "next-common/components/popup/wrapper/Popup";
import React from "react";
import BountyDetailPopupSummary from "./bountyDetailPopupSummary";
import BountyDetailPopupTabs from "./tabsContent/index";

function BountyDetailPopup({ onClose, total, item }) {
  return (
    <Popup
      title="Bounty Detail"
      className="p-6"
      size={PopupSize.MEDIUM}
      onClose={onClose}
    >
      <BountyDetailPopupSummary item={item} />
      <BountyDetailPopupTabs total={total} bountyIndex={item.bountyIndex} />
    </Popup>
  );
}

export default React.memo(BountyDetailPopup);
