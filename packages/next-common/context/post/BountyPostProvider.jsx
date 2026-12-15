import React, { useMemo } from "react";
import { PostProvider } from "next-common/context/post";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import createBountyPostResource from "next-common/utils/treasury/bounty/postResource";

export default function BountyPostProvider({ pallet, post, children }) {
  const resource = useMemo(
    () => createBountyPostResource(getBountyDetailConfig(pallet)),
    [pallet],
  );

  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      {children}
    </PostProvider>
  );
}
