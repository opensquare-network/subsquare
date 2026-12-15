import React from "react";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { useOnchainData } from "next-common/context/post";
import useMultiAssetChildBountyTimelineData from "../multiAssetChildBounty/useMultiAssetChildBountyTimelineData";
import ChildBountyDetailTabs from "./childBountyDetailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/multiAssetBounty/metadata"),
);

export default function MultiAssetChildBountiesDetailMultiTabs() {
  const timelineData = useMultiAssetChildBountyTimelineData(useOnchainData());
  return (
    <ChildBountyDetailTabs Metadata={Metadata} timelineData={timelineData} />
  );
}
