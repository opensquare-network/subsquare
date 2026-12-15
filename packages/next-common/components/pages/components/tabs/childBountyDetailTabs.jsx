import React from "react";
import { usePost } from "next-common/context/post";
import TreasuryDetailTabs from "./treasuryDetailTabs";

export default function ChildBountyDetailTabs({ Metadata, timelineData }) {
  const { index, parentBountyId, onchainData } = usePost();
  const { address, assetKind, description, value } = onchainData;
  // Storage can be removed after settlement. Keep the indexed fields available.
  const parent = parentBountyId ?? onchainData.parentBountyId;
  const meta = onchainData.meta ?? {
    ...(parent != null && { parentBounty: parent }),
    ...(value != null && { value }),
  };
  return (
    <TreasuryDetailTabs
      metadata={
        <Metadata
          id={index}
          meta={meta}
          address={address}
          assetKind={assetKind}
          description={description}
        />
      }
      timelineData={timelineData}
    />
  );
}
