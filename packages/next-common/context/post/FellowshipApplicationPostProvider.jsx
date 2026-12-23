import React from "react";
import { PostProvider } from "next-common/context/post";
import { applicationResource } from "next-common/utils/fellowship/application/postResource";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import FellowshipApplicationArticleMoreMenu from "next-common/components/articleMoreMenu/fellowshipApplicationArticleMoreMenu";

export default function FellowshipApplicationPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post._id ?? post.applicationUid}
      post={post}
      resource={applicationResource}
    >
      <ArticleMenuProvider value={FellowshipApplicationArticleMoreMenu}>
        {children}
      </ArticleMenuProvider>
    </PostProvider>
  );
}
