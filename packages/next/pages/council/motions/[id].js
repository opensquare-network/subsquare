import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import CommonMotionDetail from "next-common/components/pages/components/motion/commonMotionDetail";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { EmptyList } from "next-common/utils/constants";
import { getBannerUrl } from "next-common/utils/banner";
import { usePost } from "next-common/context/post";
import MotionPostProvider from "next-common/context/post/MotionPostProvider";
import CheckUnFinalized from "next-common/components/motion/checkUnFinalized";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { fetchDetailComments } from "next-common/services/detail";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import { usePageProps } from "next-common/context/page";
import CollectiveProvider from "next-common/context/collective";
import Chains from "next-common/utils/consts/chains";
import { useChain } from "next-common/context/chain";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";

function MotionContent() {
  const motion = usePost();

  // eslint-disable-next-line react-hooks/immutability
  motion.status = motion.state?.state;

  return (
    <MaybeSimaContent>
      <ContentWithComment>
        <CommonMotionDetail />
      </ContentWithComment>
    </MaybeSimaContent>
  );
}

function MotionContentWithNullGuard() {
  const motion = usePost();
  const { id } = usePageProps();

  if (!motion) {
    return <CheckUnFinalized id={id} />;
  }

  return <MotionContent />;
}

function MotionPageImpl() {
  const motion = usePost();
  const desc = getMetaDesc(motion);
  return (
    <DetailLayout
      seoInfo={{
        title: motion?.title,
        desc,
        ogImage: getBannerUrl(motion?.bannerCid),
      }}
      hasSidebar
    >
      <MotionContentWithNullGuard />
    </DetailLayout>
  );
}

export default function MotionPage({ motion }) {
  const chain = useChain();

  let pallet = "council";
  if ([Chains.acala, Chains.karura].includes(chain)) {
    pallet = "generalCouncil";
  }

  return (
    <CollectiveProvider pallet={pallet}>
      <MotionPostProvider post={motion}>
        <MotionPageImpl />
      </MotionPostProvider>
    </CollectiveProvider>
  );
}

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;

    const { result: motion } = await backendApi.fetch(`motions/${id}`);
    if (!motion) {
      return getNullDetailProps(id, { motion: null });
    }

    const comments = await fetchDetailComments(
      `motions/${motion._id}/comments`,
      context,
    );
    const tracksProps = await fetchOpenGovTracksProps();

    return {
      props: {
        motion: motion ?? null,
        comments: comments ?? EmptyList,
        ...tracksProps,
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
