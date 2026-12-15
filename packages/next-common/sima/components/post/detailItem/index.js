import ArticleContent from "./articleContent";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";

export default function DetailItem() {
  return (
    <DetailContentBase title={<PostTitle />} meta={<PostMeta />}>
      <ArticleContent className="mt-6" />
    </DetailContentBase>
  );
}
