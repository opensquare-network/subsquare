import { PostProvider } from "next-common/context/post";
import useReferendumDetailConfig from "next-common/hooks/referendum/useReferendumDetailConfig";
import createReferendumPostResource from "next-common/utils/referendum/postResource";
import { useMemo } from "react";
import { CommentBehaviorProvider } from "next-common/context/post/commentBehavior";
import { getCommentBehavior } from "next-common/utils/comment/behavior";

export default function ReferendumPostProvider({ children, post }) {
  const config = useReferendumDetailConfig();
  const resource = useMemo(
    () => createReferendumPostResource(config),
    [config],
  );
  const commentBehavior = useMemo(
    () => getCommentBehavior(config.detailType, config.comments),
    [config],
  );

  return (
    <PostProvider key={post?._id} post={post} resource={resource}>
      <CommentBehaviorProvider behavior={commentBehavior}>
        {children}
      </CommentBehaviorProvider>
    </PostProvider>
  );
}
