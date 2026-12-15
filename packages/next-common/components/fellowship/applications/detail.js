import ContentWithComment from "next-common/components/detail/common/contentWithComment";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import ArticleContent from "./articleContent";
import useSetEdit from "next-common/components/detail/common/hooks/useSetEdit";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";

function DetailItem() {
  const setIsEdit = useSetEdit();

  return (
    <DetailContentBase title={<PostTitle />} meta={<PostMeta />}>
      <ArticleContent setIsEdit={setIsEdit} />
    </DetailContentBase>
  );
}

export default function ApplicationDetail() {
  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        <ContentWithComment>
          <DetailItem />
        </ContentWithComment>
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}
