import React from "react";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { usePost } from "next-common/context/post";
import useMultiAssetBountyTimelineData from "../multiAssetBounty/useMultiAssetBountyTimelineData";
import { fetchMultiAssetChildBounties } from "../bounty/bountyStatistics/proposalsPopup/context";
import BountyDetailTabs from "./bountyDetailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/multiAssetBounty/metadata"),
);
const ChildBountiesTable = dynamicClientOnly(() =>
  import(
    "next-common/components/pages/components/multiAssetBounty/childBountiesTable"
  ),
);

export default function MultiAssetBountiesDetailMultiTabs() {
  const { bountyIndex, onchainData } = usePost();
  const timelineData = useMultiAssetBountyTimelineData(onchainData);
  // Settled bounties can leave chain storage while the indexed value remains.
  const meta =
    onchainData.meta ??
    (onchainData.value == null ? {} : { value: onchainData.value });
  return (
    <BountyDetailTabs
      metadata={
        <Metadata
          id={bountyIndex}
          meta={meta}
          address={onchainData.address}
          assetKind={onchainData.assetKind}
          description={onchainData.description}
        />
      }
      timelineData={timelineData}
      ChildBountiesTable={ChildBountiesTable}
      fetchChildBounties={fetchMultiAssetChildBounties}
    />
  );
}
