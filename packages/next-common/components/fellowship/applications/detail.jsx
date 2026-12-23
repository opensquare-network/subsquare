import React from "react";
import FellowshipApplicationPostProvider from "next-common/context/post/FellowshipApplicationPostProvider";
import { usePostState } from "next-common/context/post";
import FellowshipApplicationTag from "next-common/components/tags/state/fellowshipApplication";
import { applicationConfig } from "next-common/utils/fellowship/application/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "./articleContent";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import FellowshipApplicationArticleMoreMenu from "next-common/components/articleMoreMenu/fellowshipApplicationArticleMoreMenu";

function ApplicationContent() {
  const state = usePostState();
  return (
    <OffChainDetail state={state && <FellowshipApplicationTag state={state} />}>
      {(setIsEdit) => (
        <ArticleMenuProvider value={FellowshipApplicationArticleMoreMenu}>
          <ArticleContent setIsEdit={setIsEdit} />
        </ArticleMenuProvider>
      )}
    </OffChainDetail>
  );
}

export default function FellowshipApplicationDetailPage({ detail }) {
  if (!detail) {
    return <NotFoundDetail breadcrumbItems={applicationConfig.breadcrumbs} />;
  }
  return (
    <FellowshipApplicationPostProvider post={detail}>
      <ApplicationContent />
    </FellowshipApplicationPostProvider>
  );
}
