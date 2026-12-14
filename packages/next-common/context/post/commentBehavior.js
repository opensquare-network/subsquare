import { createContext, useContext } from "react";

const CommentBehaviorContext = createContext(null);

export const CommentBehaviorProvider = CommentBehaviorContext.Provider;

export function useCommentBehavior() {
  const behavior = useContext(CommentBehaviorContext);
  if (!behavior) {
    throw new Error("useCommentBehavior must be used within PostProvider");
  }

  return behavior;
}
