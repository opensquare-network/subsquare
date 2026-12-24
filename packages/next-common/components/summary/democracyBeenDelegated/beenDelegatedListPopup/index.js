import React from "react";
import DelegationTabList from "./delegationTabList";
import DelegationSummary from "./delegationSummary";
import dynamicPopup from "next-common/lib/dynamic/popup";
import DelegatorRefresh from "next-common/components/delegation/delegatorRefresh";

const BaseVotesPopup = dynamicPopup(() =>
  import("next-common/components/popup/baseVotesPopup"),
);

export default function BeenDelegatedListPopup({
  refresh,
  delegations,
  beenDelegatedList,
  setShow,
}) {
  return (
    <BaseVotesPopup
      title="Been Delegated"
      extra={<DelegatorRefresh refresh={refresh} />}
      onClose={() => setShow(false)}
    >
      <DelegationSummary
        delegations={delegations}
        beenDelegatedList={beenDelegatedList}
      />
      <DelegationTabList beenDelegatedList={beenDelegatedList} />
    </BaseVotesPopup>
  );
}
