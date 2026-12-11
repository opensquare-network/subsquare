import { createContext, useContext } from "react";

const CommentBehaviorContext = createContext(null);

export function CommentBehaviorProvider({ behavior, children }) {
  return (
    <CommentBehaviorContext.Provider value={behavior}>
      {children}
    </CommentBehaviorContext.Provider>
  );
}

export function useCommentBehavior() {
  const behavior = useContext(CommentBehaviorContext);
  if (!behavior) {
    throw new Error(
      "useCommentBehavior must be used within CommentBehaviorProvider",
    );
  }

  return behavior;
}
