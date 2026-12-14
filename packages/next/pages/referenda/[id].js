import { usePost, usePostTitle } from "next-common/context/post";
import ReferendumPostProvider from "next-common/context/post/ReferendumPostProvider";
import { withCommonProps } from "next-common/lib";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import { backendApi } from "next-common/services/nextApi";
import {
  gov2ReferendumsCommentApi,
  gov2ReferendumsDetailApi,
  gov2ReferendumsVoteStatsApi,
  gov2TracksApi,
  gov2ReferendaAppendantApi,
} from "next-common/services/url";
import { EmptyList } from "next-common/utils/constants";
import CheckUnFinalized from "next-common/components/referenda/checkUnFinalized";
import ReferendumDetailBreadcrumb from "next-common/components/referenda/detailBreadcrumb";
import DetailLayout from "next-common/components/layout/DetailLayout/referendaDetailLayout";
import DefaultDetailLayout from "next-common/components/layout/DetailLayout";
import { fetchDetailComments } from "next-common/services/detail";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { isNumericId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { usePageProps } from "next-common/context/page";
import { ReferendumContent } from "next-common/components/pages/components/referenda/referendaContent";
import {
  ReferendaPalletProvider,
  referendaPallets,
} from "next-common/context/referenda/pallet";

function ReferendumPageImpl() {
  const { id } = usePageProps();
  const detail = usePost();
  const title = usePostTitle();
  const Layout = detail ? DetailLayout : DefaultDetailLayout;

  const seoInfo = {
    title,
    desc: getMetaDesc(detail),
    ogImage: getBannerUrl(detail?.bannerCid),
  };

  return (
    <Layout
      hasSidebar
      seoInfo={seoInfo}
      breadcrumbs={<ReferendumDetailBreadcrumb />}
    >
      {detail ? <ReferendumContent key={id} /> : <CheckUnFinalized id={id} />}
    </Layout>
  );
}

export default function ReferendumPage({ detail }) {
  return (
    <ReferendaPalletProvider pallet={referendaPallets.openGov}>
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
      gov2ReferendumsDetailApi(id),
    );
    if (!detail) {
      return getNullDetailProps(id, { voteStats: {} });
    }

    const comments = await fetchDetailComments(
      gov2ReferendumsCommentApi(detail?._id),
      context,
    );

    const { result: voteStats } = await backendApi.fetch(
      gov2ReferendumsVoteStatsApi(id),
    );
    const { result: tracksDetail } = await backendApi.fetch(gov2TracksApi);

    const { result: appendants } = await backendApi.fetch(
      gov2ReferendaAppendantApi(id),
    );

    const tracksProps = await fetchOpenGovTracksProps();

    return {
      props: {
        detail,
        voteStats: voteStats ?? {},
        comments: comments ?? EmptyList,
        tracksDetail: tracksDetail ?? null,
        appendants: appendants ?? [],

        ...tracksProps,
      },
    };
  },
  // A referendum is addressed by its referendum index.
  { validateParams: { id: isNumericId } },
);
