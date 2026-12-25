import React from "react";
import {
  Democracy,
  Referenda,
  useModuleTab,
} from "next-common/components/profile/votingHistory/common";
import NewDelegateButton from "next-common/components/summary/allDelegation/newDelegateButton";
import DemocracyNewDelegation from "next-common/components/summary/democracySummaryDelegation/newDelegation";
import ReferendaMembers from "./referenda/members";
import DemocracyMembers from "./democracy/members";
import DelegatesList from "./common/delegatesList";

const modules = {
  [Referenda]: { Members: ReferendaMembers, DelegateButton: NewDelegateButton },
  [Democracy]: {
    Members: DemocracyMembers,
    DelegateButton: DemocracyNewDelegation,
  },
};

export default function DelegatesSection() {
  const tab = useModuleTab();
  if (!modules[tab]) return null;
  return <DelegatesList key={tab} tab={tab} {...modules[tab]} />;
}
