import { usePost, usePostTitle } from "next-common/context/post";
import ReferendumPostProvider from "next-common/context/post/ReferendumPostProvider";
import { getOpenGovReferendumServerSideProps } from "next-common/services/serverSide/referenda/detail";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { getBannerUrl } from "next-common/utils/banner";
import CheckUnFinalized from "next-common/components/referenda/checkUnFinalized";
import ReferendumDetailBreadcrumb from "next-common/components/referenda/detailBreadcrumb";
import DetailLayout from "next-common/components/layout/DetailLayout/referendaDetailLayout";
import DefaultDetailLayout from "next-common/components/layout/DetailLayout";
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

export const getServerSideProps = getOpenGovReferendumServerSideProps;
