import React from "react";
import CollectiveProvider from "next-common/context/collective";
import MotionPostProvider from "next-common/context/post/MotionPostProvider";
import { usePost, usePostTitle } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import useSubscribeMotionDetail from "next-common/hooks/motion/useSubscribeMotionDetail";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import DetailLayout from "next-common/components/layout/DetailLayout";
import CheckUnFinalized from "next-common/components/motion/checkUnFinalized";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import CommonMotionDetail from "./commonMotionDetail";

function MotionLayout({ ActionsProvider, hasSidebar, children }) {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = useDetailPageSeoInfo();
  const title = usePostTitle();
  useSubscribeMotionDetail();
  return (
    <DetailLayout
      seoInfo={{ ...seoInfo, title: post ? title : undefined }}
      hasSidebar={hasSidebar}
    >
      {post ? (
        <ActionsProvider>
          <ContentWithComment>{children}</ContentWithComment>
        </ActionsProvider>
      ) : (
        <CheckUnFinalized key={id} id={id} />
      )}
    </DetailLayout>
  );
}

export default function MotionDetailPage({
  detail,
  pallet,
  ActionsProvider = MaybeSimaContent,
  hasSidebar = true,
  children = <CommonMotionDetail />,
}) {
  return (
    <CollectiveProvider pallet={pallet}>
      <MotionPostProvider post={detail}>
        <MotionLayout ActionsProvider={ActionsProvider} hasSidebar={hasSidebar}>
          {children}
        </MotionLayout>
      </MotionPostProvider>
    </CollectiveProvider>
  );
}
