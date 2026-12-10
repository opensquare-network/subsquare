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
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";
import CollectiveProvider, {
  collectivePallets,
} from "next-common/context/collective";

function FinancialMotionContent() {
  const motion = usePost();

  // eslint-disable-next-line react-hooks/immutability
  motion.status = motion.state?.state;

  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        <ContentWithComment>
          <CommonMotionDetail />
        </ContentWithComment>
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}

function MotionContentWithNullGuard() {
  const motion = usePost();
  const { id } = usePageProps();

  if (!motion) {
    return <CheckUnFinalized id={id} />;
  }

  return <FinancialMotionContent />;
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
  return (
    <CollectiveProvider pallet={collectivePallets.financialCouncil}>
      <MotionPostProvider post={motion}>
        <MotionPageImpl />
      </MotionPostProvider>
    </CollectiveProvider>
  );
}

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { id } = context.query;
    const { result: motion } = await backendApi.fetch(
      `financial-motions/${id}`,
    );
    if (!motion) {
      return getNullDetailProps(id, { motion: null });
    }

    const comments = await fetchDetailComments(
      `financial-motions/${motion._id}/comments`,
      context,
    );
    const tracksProps = await fetchOpenGovTracksProps();

    return {
      props: {
        motion,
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
