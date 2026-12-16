import React from "react";
import { PostProvider } from "next-common/context/post";
import { polkassemblyResource } from "next-common/utils/polkassembly/postResource";

export default function PolkassemblyPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post.polkassemblyId ?? post._id}
      post={post}
      resource={polkassemblyResource}
    >
      {children}
    </PostProvider>
  );
}
