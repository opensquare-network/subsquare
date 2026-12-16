import React from "react";
import FellowshipApplicationPostProvider from "next-common/context/post/FellowshipApplicationPostProvider";
import { applicationConfig } from "next-common/utils/fellowship/application/detailConfig";
import NotFoundDetail from "next-common/components/notFoundDetail";
import OffChainDetail from "next-common/components/detail/common/offChainDetail";
import ArticleContent from "./articleContent";

export default function FellowshipApplicationDetailPage({ detail }) {
  if (!detail) {
    return <NotFoundDetail breadcrumbItems={applicationConfig.breadcrumbs} />;
  }
  return (
    <FellowshipApplicationPostProvider post={detail}>
      <OffChainDetail>
        {(setIsEdit) => <ArticleContent setIsEdit={setIsEdit} />}
      </OffChainDetail>
    </FellowshipApplicationPostProvider>
  );
}
