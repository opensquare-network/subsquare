import React from "react";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";

export default function OffChainPostActionsProvider({ children }) {
  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        {children}
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}
