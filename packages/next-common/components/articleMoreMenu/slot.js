import { createContext, useContext } from "react";

const ArticleMenuContext = createContext(null);

export const ArticleMenuProvider = ArticleMenuContext.Provider;

export function useArticleMenu() {
  return useContext(ArticleMenuContext);
}
