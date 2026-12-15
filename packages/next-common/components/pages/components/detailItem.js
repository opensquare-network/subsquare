import DetailContentBase from "next-common/components/detail/common/detailBase";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";

export default function DetailItem() {
  return (
    <DetailContentBase title={<PostTitle />} meta={<PostMeta />}>
      <MaybeSimaDiscussionArticleContent />
    </DetailContentBase>
  );
}
