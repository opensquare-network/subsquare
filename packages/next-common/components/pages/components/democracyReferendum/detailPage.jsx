import React from "react";
import DemocracyReferendumPostProvider from "next-common/context/post/DemocracyReferendumPostProvider";
import { DemocracyReferendumStatusProvider } from "next-common/context/democracy/referenda/status";
import { usePost } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import DetailLayout from "next-common/components/layout/DetailLayout";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import CheckUnFinalized from "next-common/components/democracy/referendum/checkUnFinalized";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import DemocracyReferendaDetail from "next-common/components/detail/Democracy/referendum";

function ReferendumLayout({ navigation, Vote, children, kintsugi }) {
  const post = usePost();
  const { id } = usePageProps();
  const seoInfo = useDetailPageSeoInfo();
  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar>
      {post ? (
        <DemocracyReferendumStatusProvider kintsugi={kintsugi}>
          <MaybeSimaContent>
            <ContentWithComment>
              <DemocracyReferendaDetail
                navigation={navigation}
                kintsugi={kintsugi}
              />
              <Vote />
              {children}
            </ContentWithComment>
          </MaybeSimaContent>
        </DemocracyReferendumStatusProvider>
      ) : (
        <CheckUnFinalized key={id} id={id} />
      )}
    </DetailLayout>
  );
}

export default function DemocracyReferendumDetailPage({ detail, ...props }) {
  return (
    <DemocracyReferendumPostProvider post={detail}>
      <ReferendumLayout {...props} />
    </DemocracyReferendumPostProvider>
  );
}
