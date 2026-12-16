import React from "react";
import { PostProvider } from "next-common/context/post";
import { applicationResource } from "next-common/utils/fellowship/application/postResource";

export default function FellowshipApplicationPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post._id ?? post.applicationUid}
      post={post}
      resource={applicationResource}
    >
      {children}
    </PostProvider>
  );
}
