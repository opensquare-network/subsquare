import React from "react";
import dynamic from "next/dynamic";
import { useChainSettings } from "next-common/context/chain";
import { usePost, usePostState } from "next-common/context/post";
import { ClosedTag } from "next-common/components/tags/state/styled";
import DiscussionPostProvider from "next-common/context/post/DiscussionPostProvider";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "next-common/components/articleContent";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import DiscussionArticleMoreMenu from "next-common/components/articleMoreMenu/discussionArticleMoreMenu";

const SimaDiscussion = dynamic(() => import("./simaDiscussion"));

function DiscussionLayout() {
  const post = usePost();
  const state = usePostState();
  const status = state && <ClosedTag>{state}</ClosedTag>;
  const { sima } = useChainSettings();
  const isSima = sima && post.dataSource === "sima";
  if (isSima) {
    return <SimaDiscussion state={status} />;
  }
  return (
    <OffChainDetail key={post.dataSource} state={status}>
      {(setIsEdit) => (
        <ArticleMenuProvider value={DiscussionArticleMoreMenu}>
          <ArticleContent className="mt-6" setIsEdit={setIsEdit} />
        </ArticleMenuProvider>
      )}
    </OffChainDetail>
  );
}

export default function DiscussionDetailPage({ detail }) {
  if (!detail) {
    return <NotFoundDetail breadcrumbItems={[discussionConfig.list]} />;
  }
  return (
    <DiscussionPostProvider post={detail}>
      <DiscussionLayout />
    </DiscussionPostProvider>
  );
}
