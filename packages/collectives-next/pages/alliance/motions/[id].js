import { withCommonProps } from "next-common/lib";
import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { usePost } from "next-common/context/post";
import MotionPostProvider from "next-common/context/post/MotionPostProvider";
import { getBannerUrl } from "next-common/utils/banner";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import MotionContent from "next-common/components/pages/components/motion/motionContent";
import CheckUnFinalized from "next-common/components/motion/checkUnFinalized";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { fetchDetailComments } from "next-common/services/detail";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { usePageProps } from "next-common/context/page";
import CollectiveProvider, {
  collectivePallets,
} from "next-common/context/collective";

function MotionPageImpl() {
  const motion = usePost();
  const { id } = usePageProps();

  return (
    <DetailLayout
      seoInfo={{
        title: motion?.title,
        desc: getMetaDesc(motion),
        ogImage: getBannerUrl(motion?.bannerCid),
      }}
      hasSidebar
    >
      {motion ? <MotionContent /> : <CheckUnFinalized id={id} />}
    </DetailLayout>
  );
}

export default function MotionPage({ motion }) {
  return (
    <CollectiveProvider pallet={collectivePallets.allianceMotion}>
      <MotionPostProvider post={motion}>
        <MotionPageImpl />
      </MotionPostProvider>
    </CollectiveProvider>
  );
}

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;
    const { result: motion } = await backendApi.fetch(`alliance/motions/${id}`);
    if (!motion) {
      return getNullDetailProps(id, { motion: null });
    }

    const comments = await fetchDetailComments(
      `alliance/motions/${motion._id}/comments`,
      context,
    );
    const tracksProps = await fetchOpenGovTracksProps();

    return {
      props: {
        ...tracksProps,
        motion: motion ?? null,
        comments: comments ?? EmptyList,
      },
    };
  },
  // A motion is addressed by its motion index, by `<blockHeight>_<hash>`, by its hash,
  // or by its post id.
  {
    validateParams: {
      id: anyOf(isNumericId, isBlockHeightHashId, isBlockHashId, isObjectId),
    },
  },
);
