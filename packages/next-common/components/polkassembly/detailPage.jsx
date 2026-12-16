import React from "react";
import DetailItem from "./detailItem";
import PolkassemblyComments from "./comment";
import { usePolkassemblyPostData } from "next-common/hooks/polkassembly/usePolkassemblyPostData";
import { polkassemblyConfig } from "next-common/utils/polkassembly/detailConfig";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { usePost, usePostTitle } from "next-common/context/post";
import PolkassemblyPostProvider from "next-common/context/post/PolkassemblyPostProvider";
import NotFoundDetail from "next-common/components/notFoundDetail";
import { PolkassemblyCommentRepliesProvider } from "next-common/hooks/polkassembly/usePolkassemblyCommentReply";

export default function PolkassemblyDetailPage({ detail }) {
  if (!detail) {
    return <NotFoundDetail breadcrumbItems={[polkassemblyConfig.list]} />;
  }
  return (
    <PolkassemblyPostProvider post={detail}>
      <PolkassemblyDetail />
    </PolkassemblyPostProvider>
  );
}

function PolkassemblyDetail() {
  const { polkassemblyId } = usePost();
  const seoInfo = useDetailPageSeoInfo();
  const title = usePostTitle();
  const { comments, postReactions, loadingComments } = usePolkassemblyPostData({
    polkassemblyId,
  });

  return (
    <DetailLayout seoInfo={{ ...seoInfo, title }}>
      <DetailItem postReactions={postReactions} />
      <PolkassemblyCommentRepliesProvider polkassemblyId={polkassemblyId}>
        <PolkassemblyComments isLoading={loadingComments} comments={comments} />
      </PolkassemblyCommentRepliesProvider>
    </DetailLayout>
  );
}
