import React, { useEffect } from "react";
import CommentVotesProvider from "./commentVotes";

const CommentsContext = React.createContext();

export default CommentsContext;

export function CommentsProvider({ children, comments: _comments }) {
  const [comments, setComments] = React.useState(_comments);
  useEffect(() => setComments(_comments), [_comments]);
  return (
    <CommentsContext.Provider value={{ comments, setComments }}>
      <CommentVotesProvider>{children}</CommentVotesProvider>
    </CommentsContext.Provider>
  );
}

export function useComments() {
  const { comments } = React.useContext(CommentsContext);
  return comments;
}

export function useSetComments() {
  const { setComments } = React.useContext(CommentsContext);
  return setComments;
}
