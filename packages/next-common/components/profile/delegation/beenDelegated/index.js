import { Democracy, Referenda, useModuleTab } from "../../votingHistory/common";
import useBeenDelegated from "next-common/hooks/useBeenDelegated";
import DemocracyBeenDelegatedSummary from "./democracyBeenDelegatedSummary";
import DemocracyDelegators from "./democracyDelegators";
import { useMaybeServerAllBeenDelegatedList } from "next-common/utils/hooks/referenda/useAllBeenDelegatedList";
import ReferendaBeenDelegatedSummary from "./referendaBeenDelegatedSummary";
import ReferendaBeenDelegated from "./referendaBeenDelegated";
import { TabContentWrapper } from "../common/styled";
import useProfileAddress from "../../useProfileAddress";

function OpenGovBeenDelegated() {
  const address = useProfileAddress();
  const { beenDelegatedList, isLoading, refresh } =
    useMaybeServerAllBeenDelegatedList(address);

  return (
    <TabContentWrapper>
      <ReferendaBeenDelegatedSummary
        beenDelegatedList={beenDelegatedList}
        isLoading={isLoading}
      />
      <ReferendaBeenDelegated
        refresh={refresh}
        beenDelegatedList={beenDelegatedList}
        isLoading={isLoading}
      />
    </TabContentWrapper>
  );
}

function DemocracyBeenDelegated() {
  const address = useProfileAddress();
  const { delegations, beenDelegatedList, isLoading, refresh } =
    useBeenDelegated(address);

  return (
    <TabContentWrapper>
      <DemocracyBeenDelegatedSummary
        delegations={delegations}
        addressesCount={beenDelegatedList?.length}
        isLoading={isLoading}
      />
      <DemocracyDelegators
        refresh={refresh}
        delegatorsList={beenDelegatedList}
        isLoading={isLoading}
      />
    </TabContentWrapper>
  );
}

export default function BeenDelegated() {
  const moduleTab = useModuleTab();

  if (moduleTab === Referenda) {
    return <OpenGovBeenDelegated />;
  } else if (moduleTab === Democracy) {
    return <DemocracyBeenDelegated />;
  } else {
    return null;
  }
}
