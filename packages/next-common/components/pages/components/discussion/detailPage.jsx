import React, { useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import { usePost, usePostTitle } from "next-common/context/post";
import DiscussionPostProvider from "next-common/context/post/DiscussionPostProvider";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import DetailLayout from "next-common/components/layout/DetailLayout";
import NotFoundDetail from "next-common/components/notFoundDetail";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import { DetailContent } from "next-common/components/detail/common/detailBase";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import ArticleContent from "next-common/components/articleContent";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import SimaDiscussionActionsProvider from "next-common/sima/components/post/context/actionsProvider";
import SimaArticleContent from "next-common/sima/components/post/detailItem/articleContent";

function DiscussionContent({ isSima }) {
  // Keep the editor inside the keyed discussion so navigating to a new UID closes it.
  const [isEditing, setIsEdit] = useState(false);
  const ActionsProvider = isSima
    ? SimaDiscussionActionsProvider
    : OffChainPostActionsProvider;
  return (
    <ActionsProvider>
      <ContentWithComment>
        <DetailContent
          title={<PostTitle />}
          meta={<PostMeta />}
          isEditing={isEditing}
          setIsEdit={setIsEdit}
        >
          {isSima ? (
            <SimaArticleContent className="mt-6" />
          ) : (
            <ArticleContent className="mt-6" setIsEdit={setIsEdit} />
          )}
        </DetailContent>
      </ContentWithComment>
    </ActionsProvider>
  );
}

function DiscussionLayout({ allowSima }) {
  const post = usePost();
  const title = usePostTitle();
  const seoInfo = useDetailPageSeoInfo();
  const { sima } = useChainSettings();
  const isSima = (allowSima ?? sima) && post.dataSource === "sima";
  return (
    <DetailLayout seoInfo={{ ...seoInfo, title }}>
      <DiscussionContent key={post.dataSource} isSima={isSima} />
    </DetailLayout>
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
