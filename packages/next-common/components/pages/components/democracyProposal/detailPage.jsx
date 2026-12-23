import React from "react";
import { useSelector } from "react-redux";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import { usePageProps } from "next-common/context/page";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import {
  usePost,
  usePostResource,
  usePostState,
} from "next-common/context/post";
import DemocracyProposalPostProvider from "next-common/context/post/DemocracyProposalPostProvider";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import DetailLayout from "next-common/components/layout/DetailLayout";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import { DemocracyTag } from "next-common/components/tags/business";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import PublicProposalPending from "next-common/components/democracy/publicProposal/checkUnFinalized";
import ExternalProposalPending from "../external/checkUnFinalized";
import Second from "next-common/components/publicProposal/second";
import {
  getSecondSnapshot,
  isDemocracyProposalFinished,
} from "next-common/utils/democracy/proposal/state";
import useSubscribeDemocracyProposal from "next-common/hooks/democracy/proposal/useSubscribeDemocracyProposal";

function SecondSidebar({ finished }) {
  const post = usePost();
  const blockTime = useSelector(blockTimeSelector);
  const indexer = finished
    ? getSecondSnapshot(post.onchainData, blockTime)
    : null;
  return (
    <MigrationConditionalApiProvider
      indexer={indexer}
      requireHistorical={finished}
    >
      <Second finished={finished} />
    </MigrationConditionalApiProvider>
  );
}

function ProposalContent({ navigation, StatusTag, children }) {
  const post = usePost();
  const state = usePostState();
  const { democracyProposal } = usePostResource().capabilities;
  const finished = isDemocracyProposalFinished(post, democracyProposal);
  useSubscribeDemocracyProposal(finished);
  return (
    <MaybeSimaContent>
      <ContentWithComment>
        <DetailContentBase
          head={navigation}
          title={<PostTitle />}
          meta={
            <PostMeta
              typeTag={<DemocracyTag />}
              state={state && <StatusTag state={state} />}
            />
          }
        >
          <MaybeSimaDiscussionArticleContent />
        </DetailContentBase>
        {democracyProposal.hasSeconds && <SecondSidebar finished={finished} />}
        {children}
      </ContentWithComment>
    </MaybeSimaContent>
  );
}

function ProposalLayout({ children }) {
  const { id } = usePageProps();
  const post = usePost();
  const seoInfo = useDetailPageSeoInfo();
  const { detailType, capabilities } = usePostResource();
  const { hasSeconds } = capabilities.democracyProposal;
  const Pending =
    detailType === detailPageCategory.DEMOCRACY_PROPOSAL
      ? PublicProposalPending
      : ExternalProposalPending;
  return (
    <DetailLayout seoInfo={seoInfo} hasSidebar={hasSeconds}>
      {post ? children : <Pending key={id} id={id} />}
    </DetailLayout>
  );
}

export default function DemocracyProposalDetailPage({
  config,
  detail,
  navigation,
  StatusTag,
  children,
}) {
  return (
    <DemocracyProposalPostProvider config={config} post={detail}>
      <ProposalLayout>
        <ProposalContent navigation={navigation} StatusTag={StatusTag}>
          {children}
        </ProposalContent>
      </ProposalLayout>
    </DemocracyProposalPostProvider>
  );
}
