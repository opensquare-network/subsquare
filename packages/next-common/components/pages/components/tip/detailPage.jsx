import React from "react";
import CollectiveProvider from "next-common/context/collective";
import { TreasuryProvider } from "next-common/context/treasury";
import TreasuryTipPostProvider from "next-common/context/post/TreasuryTipPostProvider";
import { useOnchainData, usePost } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import DetailLayout from "next-common/components/layout/DetailLayout";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import TipDetail from "next-common/components/detail/treasury/tip";
import Tipper from "../tipper";
import TreasuryDetailTabs from "../tabs/treasuryDetailTabs";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useTipCouncil from "next-common/hooks/treasury/tip/useTipCouncil";
import useSubscribeTipDetail from "next-common/hooks/treasury/tip/useSubscribeTipDetail";
import useTipMeta from "next-common/hooks/treasury/tip/useTipMeta";
import { isTipFinished } from "next-common/utils/treasury/tip/state";
import useTipTimelineData from "next-common/hooks/treasury/tip/useTipTimelineData";
import CheckUnFinalized from "./checkUnFinalized";

const Metadata = dynamicClientOnly(() => import("./metadata"));

function TipContent() {
  const tip = useOnchainData();
  const finished = isTipFinished(tip);
  useSubscribeTipDetail(finished);
  const meta = useTipMeta(tip, finished);
  const timelineData = useTipTimelineData(tip);
  return (
    <OffChainPostActionsProvider>
      <ContentWithComment>
        <TipDetail closes={finished ? null : meta?.closes} />
        <Tipper meta={meta} finished={finished} />
        <TreasuryDetailTabs
          metadata={<Metadata tip={tip} />}
          timelineData={timelineData}
        />
      </ContentWithComment>
    </OffChainPostActionsProvider>
  );
}

function TipLayout() {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = useDetailPageSeoInfo();
  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar>
      {post ? <TipContent /> : <CheckUnFinalized key={id} id={id} />}
    </DetailLayout>
  );
}

export default function TreasuryTipDetailPage({ detail }) {
  const council = useTipCouncil();
  return (
    <CollectiveProvider pallet={council}>
      <TreasuryProvider>
        <TreasuryTipPostProvider post={detail}>
          <TipLayout />
        </TreasuryTipPostProvider>
      </TreasuryProvider>
    </CollectiveProvider>
  );
}
