import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import SummaryLayout from "next-common/components/summary/layout/layout";
import SummaryItem from "next-common/components/summary/layout/item";
import ItemsList from "./itemsList";
import { AddressUser } from "next-common/components/user";

export default function PopupContent({ data, proposalOwner, role }) {
  return (
    <>
      <Summary
        totalFiat={data?.totalPayoutFiatValue || 0}
        role={role}
        proposalOwner={proposalOwner}
      />
      <ItemsList payoutIds={data.payoutIds} />
    </>
  );
}

function Summary({ totalFiat, role, proposalOwner }) {
  return (
    <SummaryLayout>
      {proposalOwner && (
        <SummaryItem title={role} className="[&>div>div:last-child]:flex">
          <AddressUser add={proposalOwner} className="text14Bold" />
        </SummaryItem>
      )}
      <SummaryItem title="Total" className="[&>div>div:last-child]:flex">
        <ValueDisplay value={toPrecision(totalFiat)} symbol="" prefix="$" />
      </SummaryItem>
    </SummaryLayout>
  );
}
