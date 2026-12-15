import React from "react";
import { PostProvider } from "next-common/context/post";
import { tipPostResource } from "next-common/utils/treasury/tip/postResource";

export default function TreasuryTipPostProvider({ post, children }) {
  return (
    <PostProvider key={post?._id} post={post} resource={tipPostResource}>
      {children}
    </PostProvider>
  );
}
