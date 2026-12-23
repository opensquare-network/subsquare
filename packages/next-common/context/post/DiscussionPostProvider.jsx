import React from "react";
import { PostProvider } from "next-common/context/post";
import { discussionResource } from "next-common/utils/discussion/postResource";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import DiscussionArticleMoreMenu from "next-common/components/articleMoreMenu/discussionArticleMoreMenu";

export default function DiscussionPostProvider({ post, children }) {
  return (
    <PostProvider
      key={post._id ?? post.postUid}
      post={post}
      resource={discussionResource}
    >
      <ArticleMenuProvider value={DiscussionArticleMoreMenu}>
        {children}
      </ArticleMenuProvider>
    </PostProvider>
  );
}
