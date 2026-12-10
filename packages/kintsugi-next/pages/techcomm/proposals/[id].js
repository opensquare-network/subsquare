import { withCommonProps } from "next-common/lib";
import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";
import { backendApi } from "next-common/services/nextApi";
import TechcommMotionDetail from "components/motion/techcommMotionDetail";
import getMetaDesc from "next-common/utils/post/getMetaDesc";
import { EmptyList } from "next-common/utils/constants";
import DetailLayout from "next-common/components/layout/DetailLayout";
import { getBannerUrl } from "next-common/utils/banner";
import { usePost } from "next-common/context/post";
import MotionPostProvider from "next-common/context/post/MotionPostProvider";
import CheckUnFinalized from "next-common/components/motion/checkUnFinalized";
import useSubscribeMotionDetail from "next-common/hooks/motion/useSubscribeMotionDetail";
import { fetchDetailComments } from "next-common/services/detail";
import { getNullDetailProps } from "next-common/services/detail/nullDetail";
import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import { usePageProps } from "next-common/context/page";
import CollectiveProvider from "next-common/context/collective";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import useTechcommPallet from "next-common/hooks/techcomm/useTechcommPallet";

function TechCommMotionContent() {
  const motion = usePost();

  useSubscribeMotionDetail(`${motion?.height}_${motion?.hash}`);

  return (
    <MaybeSimaContent>
      <ContentWithComment>
        <TechcommMotionDetail motion={motion} />
      </ContentWithComment>
    </MaybeSimaContent>
  );
}

function TechCommMotionContentWithNullGuard() {
  const motion = usePost();
  const { id } = usePageProps();

  if (!motion) {
    return <CheckUnFinalized id={id} />;
  }

  return <TechCommMotionContent />;
}

function TechCommProposalPageImpl() {
  const motion = usePost();

  const desc = getMetaDesc(motion);
  return (
    <DetailLayout
      seoInfo={{
        title: motion?.title,
        desc,
        ogImage: getBannerUrl(motion?.bannerCid),
      }}
    >
      <TechCommMotionContentWithNullGuard />
    </DetailLayout>
  );
}

export default function TechCommProposalPage({ motion }) {
  const pallet = useTechcommPallet();
  return (
    <CollectiveProvider pallet={pallet}>
      <MotionPostProvider post={motion}>
        <TechCommProposalPageImpl />
      </MotionPostProvider>
    </CollectiveProvider>
  );
}

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;
    const { result: motion } = await backendApi.fetch(
      `tech-comm/motions/${id}`,
    );

    if (!motion) {
      return getNullDetailProps(id, { motion: null });
    }

    const comments = await fetchDetailComments(
      `tech-comm/motions/${motion._id}/comments`,
      context,
    );

    const { result: summary } = await backendApi.fetch("overview/summary");

    return {
      props: {
        motion: motion ?? null,
        comments: comments ?? EmptyList,
        summary: summary ?? {},
      },
    };
  },
  // A proposal is a tech comm motion: addressed by its motion index, by
  // `<blockHeight>_<hash>`, by its hash, or by its post id.
  {
    validateParams: {
      id: anyOf(isNumericId, isBlockHeightHashId, isBlockHashId, isObjectId),
    },
  },
);
