import React from "react";
import { PostProvider } from "next-common/context/post";
import { getAnnouncementId } from "next-common/utils/alliance/announcement";
import { announcementResource } from "next-common/utils/alliance/postResource";

export default function AllianceAnnouncementPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post?._id ?? getAnnouncementId(post)}
      post={post}
      resource={announcementResource}
    >
      {children}
    </PostProvider>
  );
}
