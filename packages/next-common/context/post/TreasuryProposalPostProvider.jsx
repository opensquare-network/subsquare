import React, { useMemo } from "react";
import { PostProvider } from "next-common/context/post";
import { useTreasuryPallet } from "next-common/context/treasury";
import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import createTreasuryProposalPostResource from "next-common/utils/treasury/proposal/postResource";

export default function TreasuryProposalPostProvider({ children, post }) {
  const config = getTreasuryProposalDetailConfig(useTreasuryPallet());
  const resource = useMemo(
    () => createTreasuryProposalPostResource(config),
    [config],
  );

  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      {children}
    </PostProvider>
  );
}
