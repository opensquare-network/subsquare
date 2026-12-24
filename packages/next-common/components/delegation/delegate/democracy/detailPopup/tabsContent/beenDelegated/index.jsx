import useBeenDelegated from "next-common/hooks/useBeenDelegated";
import DelegatorRefresh from "next-common/components/delegation/delegatorRefresh";
import DelegationTabList from "next-common/components/summary/democracyBeenDelegated/beenDelegatedListPopup/delegationTabList";

export default function DemocracyDelegateeDetailPopupBeenDelegated({
  delegate,
}) {
  const { beenDelegatedList, refresh } = useBeenDelegated(delegate.address);

  return (
    <>
      <DelegatorRefresh refresh={refresh} />
      <DelegationTabList beenDelegatedList={beenDelegatedList} />
    </>
  );
}
