import MotionSideBar from "./vote";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import PostEdit from "next-common/components/post/postEdit";
import { usePost } from "next-common/context/post";
import useSubscribeMotionDetail from "next-common/hooks/motion/useSubscribeMotionDetail";
import useSetEdit from "next-common/components/detail/common/hooks/useSetEdit";
import { useSelector } from "react-redux";
import { isEditingPostSelector } from "next-common/store/reducers/userSlice";
import MotionHead from "./head";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import MotionDetailMultiTabs from "next-common/components/pages/components/tabs/motionDetailMultiTabs";

export default function CommonMotionDetail({ head }) {
  const post = usePost();

  useSubscribeMotionDetail(`${post?.height}_${post?.hash}`);

  const isEdit = useSelector(isEditingPostSelector);
  const setIsEdit = useSetEdit();

  if (isEdit) {
    return <PostEdit setIsEdit={setIsEdit} />;
  }

  return (
    <>
      <DetailContentBase head={head}>
        {!isEdit && <MotionHead motion={post} />}
        <MaybeSimaDiscussionArticleContent />
      </DetailContentBase>
      <MotionSideBar motionHash={post.hash} motionIndex={post.motionIndex} />
      <MotionDetailMultiTabs />
    </>
  );
}
