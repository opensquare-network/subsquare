import { withCommonProps } from "next-common/lib";
import { isNumericId } from "next-common/utils/routeParams";
import { backendApi } from "next-common/services/nextApi";
import {
  ambassadorParamsApi,
  getAmbassadorReferendumCommentsUrl,
  getAmbassadorReferendumUrl,
} from "next-common/services/url";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { fetchDetailComments } from "next-common/services/detail";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { EmptyList } from "next-common/utils/constants";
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
import useSubscribeReferendumDetail from "next-common/hooks/referendum/useSubscribeReferendumDetail";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";
import {
  ReferendaPalletProvider,
  referendaPallets,
} from "next-common/context/referenda/pallet";
import useSubReferendumInfo from "next-common/hooks/referenda/useSubReferendumInfo";
import AmbassadorReferendaDetailMultiTabs from "next-common/components/pages/components/tabs/ambassadorReferendaDetailMultiTabs";

function AmbassadorContent() {
  const post = usePost();
  const { section } = usePostResource().capabilities;
  const { ambassadorParams } = usePageProps();

  useSubReferendumInfo();
  useSubscribeReferendumDetail(post?.referendumIndex);

  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        <CollectivesProvider section={section} params={ambassadorParams}>
          <ContentWithComment>
            <AmbassadorReferendaDetail />
            <FellowshipReferendumSideBar />
            <AmbassadorReferendaDetailMultiTabs />
          </ContentWithComment>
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
      {detail ? <AmbassadorContent /> : <CheckUnFinalized id={id} />}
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

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;
    const { result: detail } = await backendApi.fetch(
      getAmbassadorReferendumUrl(id),
    );
    const tracksProps = await fetchOpenGovTracksProps();
    if (!detail) {
      return getNullDetailProps(id, tracksProps);
    }

    const comments = await fetchDetailComments(
      getAmbassadorReferendumCommentsUrl(detail?._id),
      context,
    );

    const { result: ambassadorParams = {} } = await backendApi.fetch(
      ambassadorParamsApi,
    );

    return {
      props: {
        detail,
        comments: comments ?? EmptyList,
        ...tracksProps,
        ambassadorParams,
      },
    };
  },
  // An ambassador referendum is addressed by its referendum index.
  { validateParams: { id: isNumericId } },
);
