import React, { useState } from "react";
import { useAsync } from "react-use";
import SecondaryButton from "next-common/lib/button/secondary";
import { SystemMenu } from "@osn/icons/subsquare";
import { isNil } from "lodash-es";
import { GreyPanel } from "next-common/components/styled/containers/greyPanel";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { backendApi } from "next-common/services/nextApi";
import Link from "next-common/components/link";

const BountyDetailPopup = dynamicPopup(
  () => import("next-common/components/bountyDetailPopup"),
  {
    ssr: false,
  },
);

// Older API deployments ignore cards=true and omit the count.
function LegacyCount({ item, multiAsset }) {
  const prefix = multiAsset ? "multi-asset-" : "";
  const path = `treasury/${prefix}bounties/${item.bountyIndex}/${prefix}child-bounties`;
  const { value, loading } = useAsync(async () => {
    const { result } = await backendApi.fetch(path, { page: 1, pageSize: 1 });
    return result?.total;
  }, [path]);
  if (loading || isNil(value)) return null;
  return <ChildBounties item={item} multiAsset={multiAsset} total={value} />;
}

function ChildBounties({ item, multiAsset, total }) {
  const [isOpen, setIsOpen] = useState(false);
  const label = `View child bounties for #${item.bountyIndex}`;

  return (
    <span className="mt-4 flex items-center">
      <GreyPanel className="flex-1 h-7 leading-7 px-3 text-textTertiary text12Medium flex items-center">
        Child Bounties&nbsp;
        <span className="text12Medium text-textSecondary">{total}</span>
      </GreyPanel>
      {multiAsset && total > 0 ? (
        <Link
          href={`/treasury/multi-asset-child-bounties?parentBountyId=${item.bountyIndex}`}
          aria-label={label}
          className="ml-2 inline-flex items-center justify-center h-7 w-7 rounded-md border border-neutral400 hover:border-neutral500 text-textPrimary bg-neutral100"
        >
          <SystemMenu className="w-4 h-4" />
        </Link>
      ) : (
        <SecondaryButton
          aria-label={label}
          disabled={total === 0}
          size="small"
          className="ml-2 p-0 h-7 w-7"
          onClick={() => setIsOpen(true)}
        >
          <SystemMenu className={"w-4 h-4"} />
        </SecondaryButton>
      )}
      {isOpen && (
        <BountyDetailPopup
          total={total}
          item={item}
          onClose={() => setIsOpen(false)}
        />
      )}
    </span>
  );
}

function CardChildBounties({ item, multiAsset = false }) {
  if (isNil(item?.bountyIndex)) return null;
  if (isNil(item.childBountiesCount)) {
    return <LegacyCount item={item} multiAsset={multiAsset} />;
  }
  return (
    <ChildBounties
      item={item}
      multiAsset={multiAsset}
      total={item.childBountiesCount}
    />
  );
}

export default React.memo(CardChildBounties);
