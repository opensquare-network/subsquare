import React from "react";
import { PostProvider } from "next-common/context/post";
import { evidenceResource } from "next-common/utils/fellowship/evidence/postResource";

export default function EvidencePostProvider({ post, children }) {
  return (
    <PostProvider key={post._id} post={post} resource={evidenceResource}>
      {children}
    </PostProvider>
  );
}
