import React from "react";
import { TreasuryProvider } from "next-common/context/treasury";
import TreasuryProposalPostProvider from "next-common/context/post/TreasuryProposalPostProvider";
import { usePost } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import DetailLayout from "next-common/components/layout/DetailLayout";
import CheckUnFinalized from "next-common/components/treasury/checkUnFinalized";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import TreasuryProposalDetail from "next-common/components/detail/treasury/proposal";
import useSubscribeTreasuryProposalDetail from "next-common/hooks/treasury/proposal/useSubscribeTreasuryProposalDetail";

function ProposalContent({ children }) {
  useSubscribeTreasuryProposalDetail();
  return (
    <MaybeSimaContent>
      <ContentWithComment>
        <TreasuryProposalDetail />
        {children}
      </ContentWithComment>
    </MaybeSimaContent>
  );
}

function ProposalLayout({ children }) {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = {
    title: post?.title,
    desc: getMetaDesc(post),
    ogImage: getBannerUrl(post?.bannerCid),
  };

  return (
    <DetailLayout seoInfo={seoInfo}>
      {post ? (
        <ProposalContent>{children}</ProposalContent>
      ) : (
        <CheckUnFinalized key={id} id={id} storage="Proposals" />
      )}
    </DetailLayout>
  );
}

export default function TreasuryProposalDetailPage({
  pallet,
  detail,
  children,
}) {
  return (
    <TreasuryProvider pallet={pallet}>
      <TreasuryProposalPostProvider post={detail}>
        <ProposalLayout>{children}</ProposalLayout>
      </TreasuryProposalPostProvider>
    </TreasuryProvider>
  );
}
