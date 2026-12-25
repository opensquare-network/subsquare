import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import {
  useColumnsDef,
  Title,
} from "next-common/components/profile/delegation/delegatedVotes/openGovDelegationList";
import DelegationList from "next-common/components/profile/delegation/common/delegationList";
import RemoveDelegation from "next-common/components/summary/democracyAllMyDelegationPopup/remove";
import AllDelegationsBar from "next-common/components/summary/democracyAllMyDelegationPopup/allDelegationBar";

export default function OpenGovDelegationList({ delegations }) {
  const sharedColumnsDef = useColumnsDef();

  const columnsDef = [
    ...sharedColumnsDef,
    {
      name: "",
      style: {
        textAlign: "right",
        width: 80,
        minWidth: 80,
      },
      render: (item) => (
        <RemoveDelegation key="action" trackId={item.trackId} />
      ),
    },
  ];

  return (
    <>
      <Title delegations={delegations} />
      <SecondaryCard>
        <div className="flex flex-col gap-[16px]">
          {delegations?.length > 0 && (
            <AllDelegationsBar delegations={delegations} />
          )}
          <DelegationList
            isLoading={!delegations}
            delegations={delegations}
            columnsDef={columnsDef}
          />
        </div>
      </SecondaryCard>
    </>
  );
}
