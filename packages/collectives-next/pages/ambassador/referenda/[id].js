import { getAmbassadorReferendumServerSideProps } from "next-common/services/serverSide/referenda/detail";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import ReferendumPostProvider from "next-common/context/post/ReferendumPostProvider";
import { usePageProps } from "next-common/context/page";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import DetailLayout from "next-common/components/layout/DetailLayout";
import ReferendumDetailBreadcrumb from "next-common/components/referenda/detailBreadcrumb";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import CheckUnFinalized from "next-common/components/referenda/checkUnFinalized";
import AmbassadorReferendaDetail from "next-common/components/detail/ambassador";
import FellowshipReferendumSideBar from "next-common/components/pages/components/fellowship/referendum/sidebar";
import CollectivesProvider from "next-common/context/collectives/collectives";
import FellowshipVotesProvider from "next-common/context/collectives/fellowshipVotes";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { useReferendumVotingFinishIndexer } from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import useSubscribeReferendumDetail from "next-common/hooks/referendum/useSubscribeReferendumDetail";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";
import {
  ReferendaPalletProvider,
  referendaPallets,
} from "next-common/context/referenda/pallet";
import { ReferendumInfoProvider } from "next-common/context/referenda/info";
import AmbassadorReferendaDetailMultiTabs from "next-common/components/pages/components/tabs/ambassadorReferendaDetailMultiTabs";

function AmbassadorContent() {
  const post = usePost();
  const { section } = usePostResource().capabilities;
  const { ambassadorParams } = usePageProps();
  const indexer = useReferendumVotingFinishIndexer();

  useSubscribeReferendumDetail(post?.referendumIndex);

  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        <CollectivesProvider section={section} params={ambassadorParams}>
          <MigrationConditionalApiProvider indexer={indexer}>
            <FellowshipVotesProvider>
              <ContentWithComment>
                <AmbassadorReferendaDetail />
                <FellowshipReferendumSideBar />
                <AmbassadorReferendaDetailMultiTabs />
              </ContentWithComment>
            </FellowshipVotesProvider>
          </MigrationConditionalApiProvider>
        </CollectivesProvider>
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}

function ReferendumPageImpl() {
  const { id } = usePageProps();
  const detail = usePost();
  const title = usePostTitle();

  const seoInfo = {
    title,
    desc: getMetaDesc(detail),
    ogImage: getBannerUrl(detail?.bannerCid),
  };

  return (
    <DetailLayout
      breadcrumbs={<ReferendumDetailBreadcrumb />}
      seoInfo={seoInfo}
      hasSidebar
    >
      {detail ? (
        <ReferendumInfoProvider>
          <AmbassadorContent />
        </ReferendumInfoProvider>
      ) : (
        <CheckUnFinalized id={id} />
      )}
    </DetailLayout>
  );
}

export default function ReferendumPage({ detail }) {
  return (
    <ReferendaPalletProvider pallet={referendaPallets.ambassador}>
      <ReferendumPostProvider post={detail}>
        <ReferendumPageImpl />
      </ReferendumPostProvider>
    </ReferendaPalletProvider>
  );
}

export const getServerSideProps = getAmbassadorReferendumServerSideProps;
