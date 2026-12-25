import { getFellowshipReferendumServerSideProps } from "next-common/services/serverSide/referenda/detail";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import ReferendumPostProvider from "next-common/context/post/ReferendumPostProvider";
import { getBannerUrl } from "next-common/utils/banner";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import ReferendumDetailBreadcrumb from "next-common/components/referenda/detailBreadcrumb";
import FellowshipReferendumSideBar from "next-common/components/pages/components/fellowship/referendum/sidebar";
import CheckUnFinalized from "next-common/components/referenda/checkUnFinalized";
import FellowshipReferendaDetail from "next-common/components/detail/fellowship";
import useSubscribeReferendumDetail from "next-common/hooks/referendum/useSubscribeReferendumDetail";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { usePageProps } from "next-common/context/page";
import CollectivesProvider from "next-common/context/collectives/collectives";
import FellowshipVotesProvider from "next-common/context/collectives/fellowshipVotes";
import {
  ReferendaPalletProvider,
  referendaPallets,
} from "next-common/context/referenda/pallet";
import { ReferendumInfoProvider } from "next-common/context/referenda/info";
import FellowshipReferendaDetailMultiTabs from "next-common/components/pages/components/tabs/fellowshipReferendaDetailMultiTabs";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { useReferendumVotingFinishIndexer } from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { DiscussionCommentsWithFilterContent } from "next-common/components/detail/common/contentWithComment";
import { DropdownUrlFilterProvider } from "next-common/components/dropdownFilter/context";
import {
  discussionDefaultFilterValues,
  discussionEmptyFilterValues,
} from "next-common/components/comment/filter";
import { MaybeUseSwitchComment } from "next-common/components/detail/fellowship/fellowshipCommentsWithSwitchTabs";

function FellowshipContent() {
  const post = usePost();
  const { section } = usePostResource().capabilities;
  const { fellowshipParams } = usePageProps();

  useSubscribeReferendumDetail(post?.referendumIndex);

  return (
    <CollectivesProvider section={section} params={fellowshipParams}>
      <FellowshipVotesProvider>
        <MaybeUseSwitchComment>
          <DropdownUrlFilterProvider
            defaultFilterValues={discussionDefaultFilterValues}
            emptyFilterValues={discussionEmptyFilterValues}
          >
            <DiscussionCommentsWithFilterContent>
              <FellowshipReferendaDetail />
              <FellowshipReferendumSideBar />
              <FellowshipReferendaDetailMultiTabs />
            </DiscussionCommentsWithFilterContent>
          </DropdownUrlFilterProvider>
        </MaybeUseSwitchComment>
      </FellowshipVotesProvider>
    </CollectivesProvider>
  );
}

function ReferendumPageCommon({ children }) {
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
      {children}
    </DetailLayout>
  );
}

function ReferendumNullPage() {
  const { id } = usePageProps();
  return (
    <ReferendumPageCommon>
      <CheckUnFinalized id={id} />
    </ReferendumPageCommon>
  );
}

function ReferendumPageWithPost() {
  const indexer = useReferendumVotingFinishIndexer();

  return (
    <MigrationConditionalApiProvider indexer={indexer}>
      <ReferendumPageCommon>
        <ReferendumInfoProvider>
          <FellowshipContent />
        </ReferendumInfoProvider>
      </ReferendumPageCommon>
    </MigrationConditionalApiProvider>
  );
}

function ReferendumPageImpl() {
  const detail = usePost();
  if (!detail) {
    return <ReferendumNullPage />;
  }

  return <ReferendumPageWithPost />;
}

export default function ReferendumPage({ detail }) {
  return (
    <ReferendaPalletProvider pallet={referendaPallets.fellowship}>
      <ReferendumPostProvider post={detail}>
        <ReferendumPageImpl />
      </ReferendumPostProvider>
    </ReferendaPalletProvider>
  );
}

export const getServerSideProps = getFellowshipReferendumServerSideProps;
