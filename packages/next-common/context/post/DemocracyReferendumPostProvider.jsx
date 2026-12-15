import React from "react";
import { PostProvider } from "next-common/context/post";
import { democracyReferendumResource } from "next-common/utils/democracy/referendum/postResource";
import { getDemocracyReferendumIndex } from "next-common/utils/democracy/referendum/detailConfig";

export default function DemocracyReferendumPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post?._id ?? getDemocracyReferendumIndex(post)}
      post={post}
      resource={democracyReferendumResource}
    >
      {children}
    </PostProvider>
  );
}
