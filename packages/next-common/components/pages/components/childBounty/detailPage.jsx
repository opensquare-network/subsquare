import React from "react";
import { usePost, usePostResource } from "next-common/context/post";
import ChildBountyPostProvider from "next-common/context/post/ChildBountyPostProvider";
import { TreasuryProvider } from "next-common/context/treasury";
import { usePageProps } from "next-common/context/page";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import DetailLayout from "next-common/components/layout/DetailLayout";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import useSubscribeChildBountyDetail from "next-common/hooks/treasury/bounty/useSubscribeChildBountyDetail";
import CheckUnFinalized from "./checkUnFinalized";

function ChildBountyContent({ ActionsProvider, children }) {
  useSubscribeChildBountyDetail();
  return (
    <ActionsProvider>
      <ContentWithComment>{children}</ContentWithComment>
    </ActionsProvider>
  );
}

function ChildBountyLayout({ children }) {
  const post = usePost();
  const { id } = usePageProps();
  const { hasSidebar } = usePostResource().capabilities.childBounty;
  const seoInfo = {
    title: post?.title,
    desc: getMetaDesc(post),
    ogImage: getBannerUrl(post?.bannerCid),
  };
  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar={hasSidebar(post?.onchainData)}>
      {post ? children : <CheckUnFinalized key={id} id={id} />}
    </DetailLayout>
  );
}

export default function ChildBountyDetailPage({
  pallet,
  detail,
  ActionsProvider,
  children,
}) {
  return (
    <TreasuryProvider>
      <ChildBountyPostProvider pallet={pallet} post={detail}>
        <ChildBountyLayout>
          <ChildBountyContent ActionsProvider={ActionsProvider}>
            {children}
          </ChildBountyContent>
        </ChildBountyLayout>
      </ChildBountyPostProvider>
    </TreasuryProvider>
  );
}
