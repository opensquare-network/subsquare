import { useMemo } from "react";
import { pick } from "lodash-es";
import {
  emptyFilterValues,
  defaultFilterValues,
  discussionEmptyFilterValues,
  discussionDefaultFilterValues,
} from "next-common/components/comment/filter";
import { DropdownUrlFilterProvider } from "next-common/components/dropdownFilter/context";
import useCommentComponent from "next-common/components/useCommentComponent";
import { useDetailType, usePageProps } from "next-common/context/page";
import { usePost, usePostResource } from "next-common/context/post";
import { CommentsProvider } from "next-common/context/post/comments";
import { EditorProvider } from "next-common/context/post/editor";
import { PolkassemblyCommentRepliesProvider } from "next-common/hooks/polkassembly/usePolkassemblyCommentReply";
import { usePostCommentsData } from "next-common/hooks/usePostComments";
import { usePostCommentsFilteredData } from "next-common/hooks/usePostCommentsFilteredData";
import { usePostCommentsSimpleFilteredData } from "next-common/hooks/usePostCommentsSimpleFilteredData";
import { CommentBehaviorProvider } from "next-common/context/post/commentBehavior";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { getCommentBehavior } from "next-common/utils/comment/behavior";

function CommentsWithFilterContent({ children }) {
  const { commentsData, loading } = usePostCommentsFilteredData();
  const { component, focusEditor } = useCommentComponent({
    commentsData,
    loading,
  });

  return (
    <EditorProvider focusEditor={focusEditor}>
      {children}
      {component}
    </EditorProvider>
  );
}

export function DiscussionCommentsWithFilterContent({ children }) {
  const { commentsData, loading } = usePostCommentsSimpleFilteredData();
  const { component, focusEditor } = useCommentComponent({
    commentsData,
    loading,
  });

  return (
    <EditorProvider focusEditor={focusEditor}>
      {children}
      {component}
    </EditorProvider>
  );
}

export function CommentsContent({ children }) {
  const { commentsData, loading } = usePostCommentsData();
  const { component, focusEditor } = useCommentComponent({
    commentsData,
    loading,
  });

  return (
    <EditorProvider focusEditor={focusEditor}>
      {children}
      {component}
    </EditorProvider>
  );
}

function ContentWithCommentImpl({ children }) {
  const { comments } = usePageProps();
  const post = usePost();
  const { mode } = useCommentBehavior();

  const isReferendum = mode === "referendum";

  // The default comment filter saved for the referenda is applied to the
  // committed filter state of all visitors, the params in the url still have
  // the higher priority
  const referendaDefaultFilterValues = useMemo(() => {
    const savedFilter = post?.commentFilterSetting;
    if (!savedFilter) {
      return defaultFilterValues;
    }

    return {
      ...defaultFilterValues,
      ...pick(savedFilter, Object.keys(defaultFilterValues)),
    };
  }, [post]);

  let content;
  if (isReferendum) {
    content = (
      <DropdownUrlFilterProvider
        defaultFilterValues={referendaDefaultFilterValues}
        emptyFilterValues={emptyFilterValues}
      >
        <CommentsWithFilterContent>{children}</CommentsWithFilterContent>
      </DropdownUrlFilterProvider>
    );
  } else {
    content = (
      <DropdownUrlFilterProvider
        defaultFilterValues={discussionDefaultFilterValues}
        emptyFilterValues={discussionEmptyFilterValues}
      >
        <DiscussionCommentsWithFilterContent>
          {children}
        </DiscussionCommentsWithFilterContent>
      </DropdownUrlFilterProvider>
    );
  }

  return (
    <CommentsProvider comments={comments}>
      <PolkassemblyCommentRepliesProvider
        polkassemblyId={post.polkassemblyId}
        polkassemblyPostType={post.polkassemblyPostType}
      >
        {content}
      </PolkassemblyCommentRepliesProvider>
    </CommentsProvider>
  );
}

export default function ContentWithComment({ children }) {
  const detailType = useDetailType();
  const resource = usePostResource();
  const behavior = useMemo(
    () => getCommentBehavior(detailType, resource?.capabilities?.comments),
    [detailType, resource?.capabilities?.comments],
  );

  return (
    <CommentBehaviorProvider behavior={behavior}>
      <ContentWithCommentImpl>{children}</ContentWithCommentImpl>
    </CommentBehaviorProvider>
  );
}
