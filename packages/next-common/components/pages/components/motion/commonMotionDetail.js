import MotionSideBar from "./vote";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import { usePost } from "next-common/context/post";
import { useSelector } from "react-redux";
import { isEditingPostSelector } from "next-common/store/reducers/userSlice";
import MotionHead from "./head";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import StandardMotionTabs from "./detailTabs";

export default function CommonMotionDetail({ head }) {
  const post = usePost();

  const isEdit = useSelector(isEditingPostSelector);

  return (
    <>
      <DetailContentBase head={head}>
        <MotionHead motion={post} />
        <MaybeSimaDiscussionArticleContent />
      </DetailContentBase>
      {!isEdit && (
        <>
          <MotionSideBar
            motionHash={post.hash ?? post.onchainData?.hash}
            motionIndex={post.motionIndex ?? post.onchainData?.index}
          />
          <StandardMotionTabs />
        </>
      )}
    </>
  );
}
