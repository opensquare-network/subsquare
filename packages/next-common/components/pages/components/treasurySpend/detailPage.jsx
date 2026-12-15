import React from "react";
import { TreasuryProvider } from "next-common/context/treasury";
import TreasurySpendPostProvider from "next-common/context/post/TreasurySpendPostProvider";
import { useOnchainData, usePost } from "next-common/context/post";
import { PapiProvider } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import DetailLayout from "next-common/components/layout/DetailLayout";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import CheckUnFinalized from "next-common/components/treasury/checkUnFinalized";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import TreasurySpendDetail from "next-common/components/detail/treasury/spend";
import TreasurySpendPayout from "next-common/components/detail/treasury/spend/payout";
import TreasuryDetailTabs from "next-common/components/pages/components/tabs/treasuryDetailTabs";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useTreasurySpendTimelineData from "next-common/hooks/treasury/spend/useTreasurySpendTimelineData";
import useSubscribeTreasurySpendDetail from "next-common/hooks/treasury/spend/useSubscribeTreasurySpendDetail";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/detail/treasury/spend/metadata"),
);

function SpendContent() {
  useSubscribeTreasurySpendDetail();
  const spend = useOnchainData();
  const timelineData = useTreasurySpendTimelineData(spend);
  return (
    <MaybeSimaContent>
      <ContentWithComment>
        <PapiProvider>
          <TreasurySpendDetail />
          <TreasurySpendPayout />
          <TreasuryDetailTabs
            metadata={<Metadata spend={spend} />}
            timelineData={timelineData}
            indent={false}
          />
        </PapiProvider>
      </ContentWithComment>
    </MaybeSimaContent>
  );
}

function SpendLayout() {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = useDetailPageSeoInfo();
  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar>
      {post ? (
        <SpendContent />
      ) : (
        <CheckUnFinalized key={id} id={id} storage="Spends" />
      )}
    </DetailLayout>
  );
}

export default function TreasurySpendDetailPage({ pallet, detail }) {
  return (
    <TreasuryProvider pallet={pallet}>
      <TreasurySpendPostProvider post={detail}>
        <SpendLayout />
      </TreasurySpendPostProvider>
    </TreasuryProvider>
  );
}
