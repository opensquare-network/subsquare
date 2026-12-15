import React, { useMemo } from "react";
import { PostProvider } from "next-common/context/post";
import createDemocracyProposalPostResource from "next-common/utils/democracy/proposal/postResource";

export default function DemocracyProposalPostProvider({
  config,
  post,
  children,
}) {
  const resource = useMemo(
    () => createDemocracyProposalPostResource(config),
    [config],
  );
  return (
    <PostProvider post={post} resource={resource} key={post?._id}>
      {children}
    </PostProvider>
  );
}
