import React, { useState } from "react";
import { usePostTitle } from "next-common/context/post";
import useDetailPageSeoInfo from "next-common/hooks/common/useDetailPageSeoInfo";
import DetailLayout from "next-common/components/layout/DetailLayout";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import ContentWithComment from "./contentWithComment";
import { DetailContent } from "./detailBase";
import PostTitle from "./Title";
import PostMeta from "../container/Meta";

// Keep editing and comments inside the provider keyed to this post.
export default function OffChainDetail({
  children,
  state,
  ActionsProvider = OffChainPostActionsProvider,
}) {
  const [isEditing, setIsEdit] = useState(false);
  const title = usePostTitle();
  const seoInfo = useDetailPageSeoInfo();
  return (
    <DetailLayout seoInfo={{ ...seoInfo, title }}>
      <ActionsProvider>
        <ContentWithComment>
          <DetailContent
            title={<PostTitle />}
            meta={<PostMeta state={state} />}
            isEditing={isEditing}
            setIsEdit={setIsEdit}
          >
            {children(setIsEdit)}
          </DetailContent>
        </ContentWithComment>
      </ActionsProvider>
    </DetailLayout>
  );
}
