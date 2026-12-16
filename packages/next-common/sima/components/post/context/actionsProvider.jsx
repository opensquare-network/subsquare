import React from "react";
import { DiscussionArticleActionsProvider } from "./articleActionsProvider";
import { DiscussionCommentActionsProvider } from "./commentActionsProvider";
import { GeneralProxiesProvider } from "next-common/context/proxy";

export default function SimaDiscussionActionsProvider({ children }) {
  return (
    <DiscussionCommentActionsProvider>
      <DiscussionArticleActionsProvider>
        <GeneralProxiesProvider>{children}</GeneralProxiesProvider>
      </DiscussionArticleActionsProvider>
    </DiscussionCommentActionsProvider>
  );
}
