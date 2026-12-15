import React from "react";
import { usePost } from "next-common/context/post";
import BountyPostProvider from "next-common/context/post/BountyPostProvider";
import { TreasuryProvider } from "next-common/context/treasury";
import { CuratorProvider } from "next-common/context/treasury/bounties";
import { PapiProvider } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import DetailLayout from "next-common/components/layout/DetailLayout";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import useBountyCurator from "next-common/hooks/treasury/bounty/useBountyCurator";
import useSubscribeBountyDetail from "next-common/hooks/treasury/bounty/useSubscribeBountyDetail";
import CheckUnFinalized from "./checkUnFinalized";

function BountyContent({ ActionsProvider, children }) {
  useSubscribeBountyDetail();
  const { curator, params } = useBountyCurator();
  return (
    <ActionsProvider>
      <CuratorProvider curator={curator} params={params}>
        <ContentWithComment>{children}</ContentWithComment>
      </CuratorProvider>
    </ActionsProvider>
  );
}

function BountyLayout({ children }) {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = {
    title: post?.title,
    desc: getMetaDesc(post),
    ogImage: getBannerUrl(post?.bannerCid),
  };

  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar>
      {post ? (
        <PapiProvider>{children}</PapiProvider>
      ) : (
        <CheckUnFinalized key={id} id={id} />
      )}
    </DetailLayout>
  );
}

export default function BountyDetailPage({
  pallet,
  detail,
  ActionsProvider,
  children,
}) {
  return (
    <TreasuryProvider>
      <BountyPostProvider pallet={pallet} post={detail}>
        <BountyLayout>
          <BountyContent ActionsProvider={ActionsProvider}>
            {children}
          </BountyContent>
        </BountyLayout>
      </BountyPostProvider>
    </TreasuryProvider>
  );
}
