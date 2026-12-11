import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import {
  fellowshipParamsApi,
  getFellowshipReferendumCommentsUrl,
  getFellowshipReferendumUrl,
  fellowshipTracksApi,
} from "next-common/services/url";
import { EmptyList } from "next-common/utils/constants";
import { usePost, usePostTitle } from "next-common/context/post";
import ReferendumPostProvider from "next-common/context/post/ReferendumPostProvider";
import { getBannerUrl } from "next-common/utils/banner";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import ReferendumDetailBreadcrumb, {
  ReferendumDetailBreadcrumbBase,
} from "next-common/components/referenda/detailBreadcrumb";
import FellowshipReferendumSideBar from "next-common/components/pages/components/fellowship/referendum/sidebar";
import CheckUnFinalized from "next-common/components/pages/components/fellowship/checkUnFinalized";
import FellowshipReferendaDetail from "next-common/components/detail/fellowship";
import useSubscribeReferendumDetail from "next-common/hooks/referendum/useSubscribeReferendumDetail";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { fetchDetailComments } from "next-common/services/detail";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { isNumericId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { usePageProps } from "next-common/context/page";
import CollectivesProvider from "next-common/context/collectives/collectives";
import {
  ReferendaPalletProvider,
  referendaPallets,
} from "next-common/context/referenda/pallet";
import useSubReferendumInfo from "next-common/hooks/referenda/useSubReferendumInfo";
import FellowshipReferendaDetailMultiTabs from "next-common/components/pages/components/tabs/fellowshipReferendaDetailMultiTabs";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { useReferendumVotingFinishIndexer } from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { isNil } from "lodash-es";
import { DiscussionCommentsWithFilterContent } from "next-common/components/detail/common/contentWithComment";
import { DropdownUrlFilterProvider } from "next-common/components/dropdownFilter/context";
import {
  discussionDefaultFilterValues,
  discussionEmptyFilterValues,
} from "next-common/components/comment/filter";
import { MaybeUseSwitchComment } from "next-common/components/detail/fellowship/fellowshipCommentsWithSwitchTabs";

function FellowshipContent() {
  const post = usePost();
  const { fellowshipParams } = usePageProps();

  useSubReferendumInfo();

  useSubscribeReferendumDetail(post?.referendumIndex);

  return (
    <CollectivesProvider section="fellowship" params={fellowshipParams}>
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
    </CollectivesProvider>
  );
}

function UnFinalizedBreadcrumb({ id }) {
  return <ReferendumDetailBreadcrumbBase referendumIndex={id} track={null} />;
}

function ReferendumPageCommon({ breadcrumbs, postContent }) {
  const detail = usePost();
  const title = usePostTitle();

  const seoInfo = {
    title,
    desc: getMetaDesc(detail),
    ogImage: getBannerUrl(detail?.bannerCid),
  };

  return (
    <DetailLayout breadcrumbs={breadcrumbs} seoInfo={seoInfo} hasSidebar>
      {postContent}
    </DetailLayout>
  );
}

function ReferendumNullPage() {
  const { id } = usePageProps();
  return (
    <ReferendumPageCommon
      breadcrumbs={<UnFinalizedBreadcrumb id={id} />}
      postContent={<CheckUnFinalized id={id} />}
    />
  );
}

function ReferendumPageWithPost() {
  const indexer = useReferendumVotingFinishIndexer();

  return (
    <MigrationConditionalApiProvider indexer={indexer}>
      <ReferendumPageCommon
        breadcrumbs={<ReferendumDetailBreadcrumb />}
        postContent={<FellowshipContent />}
      />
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

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;

    const { result: detail } = await backendApi.fetch(
      getFellowshipReferendumUrl(id),
    );
    if (!detail) {
      return getNullDetailProps(id);
    }

    const [
      comments,
      tracksProps,
      { result: fellowshipParams = {} },
      { result: fellowshipTracksDetail = {} },
      { evidence, evidenceComments },
    ] = await Promise.all([
      fetchDetailComments(
        getFellowshipReferendumCommentsUrl(detail?._id),
        context,
      ),
      fetchOpenGovTracksProps(),
      backendApi.fetch(fellowshipParamsApi),
      backendApi.fetch(fellowshipTracksApi),
      getEvidenceProps(detail, context),
    ]);

    return {
      props: {
        detail,
        comments: comments ?? EmptyList,
        evidenceComments: evidenceComments ?? EmptyList,
        evidence,

        ...tracksProps,
        fellowshipParams,
        fellowshipTracksDetail,
      },
    };
  },
  // A fellowship referendum is addressed by its referendum index.
  { validateParams: { id: isNumericId } },
);

async function getEvidenceProps(detail, context) {
  const memberships = detail?.onchainData?.memberships || [];
  const firstMembership = memberships[0];

  if (isNil(firstMembership) || isNil(firstMembership?.evidence)) {
    return {
      evidence: null,
      evidenceComments: EmptyList,
    };
  }

  const [{ result: evidence }, evidenceComments] = await Promise.all([
    backendApi.fetch(
      `fellowship/members/${firstMembership?.who}/evidences/${firstMembership?.evidence.cid}`,
    ),
    fetchDetailComments(
      `fellowship/members/${firstMembership?.who}/evidences/${firstMembership?.evidence.cid}/comments`,
      context,
    ),
  ]);

  return {
    evidence,
    evidenceComments,
  };
}
