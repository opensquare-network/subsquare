import React from "react";
import dynamic from "next/dynamic";
import { useChainSettings } from "next-common/context/chain";
import { usePost } from "next-common/context/post";
import DiscussionPostProvider from "next-common/context/post/DiscussionPostProvider";
import { discussionConfig } from "next-common/utils/discussion/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "next-common/components/articleContent";

const SimaDiscussion = dynamic(() => import("./simaDiscussion"));

function DiscussionLayout({ allowSima }) {
  const post = usePost();
  const { sima } = useChainSettings();
  const isSima = (allowSima ?? sima) && post.dataSource === "sima";
  if (isSima) {
    return <SimaDiscussion />;
  }
  return (
    <OffChainDetail key={post.dataSource}>
      {(setIsEdit) => <ArticleContent className="mt-6" setIsEdit={setIsEdit} />}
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
