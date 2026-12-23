import React from "react";
import FellowshipApplicationPostProvider from "next-common/context/post/FellowshipApplicationPostProvider";
import { usePostState } from "next-common/context/post";
import FellowshipApplicationTag from "next-common/components/tags/state/fellowshipApplication";
import { applicationConfig } from "next-common/utils/fellowship/application/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "./articleContent";

function ApplicationContent() {
  const state = usePostState();
  return (
    <OffChainDetail state={state && <FellowshipApplicationTag state={state} />}>
      {(setIsEdit) => <ArticleContent setIsEdit={setIsEdit} />}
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
