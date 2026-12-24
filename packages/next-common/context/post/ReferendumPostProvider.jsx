import { ReferendumCurvesProvider } from "next-common/context/referenda/curves";
import { PostProvider } from "next-common/context/post";
import useReferendumDetailConfig from "next-common/hooks/referendum/useReferendumDetailConfig";
import createReferendumPostResource from "next-common/utils/referendum/postResource";
import React, { useMemo } from "react";

export default function ReferendumPostProvider({ children, post }) {
  const config = useReferendumDetailConfig();
  const resource = useMemo(
    () => createReferendumPostResource(config),
    [config],
  );

  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      <ReferendumCurvesProvider
        index={post?.onchainData?.referendumIndex ?? post?.referendumIndex}
      >
        {children}
      </ReferendumCurvesProvider>
    </PostProvider>
  );
}
