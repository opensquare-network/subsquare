import React from "react";
import { useChainSettings } from "next-common/context/chain";
import { usePost } from "next-common/context/post";
import DiscussionPostProvider from "next-common/context/post/DiscussionPostProvider";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "next-common/components/articleContent";
import SimaDiscussionActionsProvider from "next-common/sima/components/post/context/actionsProvider";
import SimaArticleContent from "next-common/sima/components/post/detailItem/articleContent";

function DiscussionLayout({ allowSima }) {
  const post = usePost();
  const { sima } = useChainSettings();
  const isSima = (allowSima ?? sima) && post.dataSource === "sima";
  return (
    <OffChainDetail
      key={post.dataSource}
      ActionsProvider={isSima ? SimaDiscussionActionsProvider : undefined}
    >
      {(setIsEdit) =>
        isSima ? (
          <SimaArticleContent className="mt-6" />
        ) : (
          <ArticleContent className="mt-6" setIsEdit={setIsEdit} />
        )
      }
    </OffChainDetail>
  );
}

export default function DiscussionDetailPage({ detail, allowSima }) {
  if (!detail) {
    return <NotFoundDetail breadcrumbItems={[discussionConfig.list]} />;
  }
  return (
    <DiscussionPostProvider post={detail}>
      <DiscussionLayout allowSima={allowSima} />
    </DiscussionPostProvider>
  );
}
