import React, { useMemo } from "react";
import { PostProvider } from "next-common/context/post";
import { getChildBountyDetailConfig } from "next-common/utils/treasury/childBounty/detailConfig";
import createChildBountyPostResource from "next-common/utils/treasury/childBounty/postResource";

export default function ChildBountyPostProvider({ pallet, post, children }) {
  const resource = useMemo(
    () => createChildBountyPostResource(getChildBountyDetailConfig(pallet)),
    [pallet],
  );
  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      {children}
    </PostProvider>
  );
}
