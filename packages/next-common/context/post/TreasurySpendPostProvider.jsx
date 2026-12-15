import React, { useMemo } from "react";
import { PostProvider } from "next-common/context/post";
import { useTreasuryPallet } from "next-common/context/treasury";
import { getTreasurySpendDetailConfig } from "next-common/utils/treasury/spend/detailConfig";
import createTreasurySpendPostResource from "next-common/utils/treasury/spend/postResource";

export default function TreasurySpendPostProvider({ children, post }) {
  const config = getTreasurySpendDetailConfig(useTreasuryPallet());
  const resource = useMemo(
    () => createTreasurySpendPostResource(config),
    [config],
  );
  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      {children}
    </PostProvider>
  );
}
