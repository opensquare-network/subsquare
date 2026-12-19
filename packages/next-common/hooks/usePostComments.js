import { useChain } from "next-common/context/chain";
import { usePost } from "next-common/context/post";
import { useComments } from "next-common/context/post/comments";
import { useMemo } from "react";
import { usePolkassemblyPostData } from "./polkassembly/usePolkassemblyPostData";
import dayjs from "dayjs";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { PolkassemblyChains } from "next-common/utils/polkassembly";
import { cloneDeep } from "lodash-es";
import { usePolkassemblyCommentRepliesContext } from "./polkassembly/usePolkassemblyCommentReply";

function getShouldReadPolkassemblyComments(chain) {
  return PolkassemblyChains.includes(chain);
}

function mergeComments(
  polkassemblyComments,
  subsquareComments,
  polkassemblyCommentReplies,
) {
  const filteredPolkassemblyComments = [];
  const newSubsquareComments = cloneDeep(subsquareComments);

  for (const polkaItem of polkassemblyComments ?? []) {
    let mergedReplies = [...(polkaItem.replies ?? [])];
    if (polkassemblyCommentReplies?.[polkaItem.id]) {
      const replies = polkassemblyCommentReplies[polkaItem.id];
      mergedReplies = [
        ...mergedReplies,
        ...replies.map((r) => ({
          ...r,
          comment_source: "subsquare-reply-to-polkassembly-comment",
        })),
      ];
    }
    mergedReplies.sort(
      (a, b) =>
        dayjs(a.createdAt || a.created_at).unix() -
        dayjs(b.createdAt || b.created_at).unix(),
    );

    const subsquareItem = newSubsquareComments.find(
      (item) => item._id === polkaItem.id,
    );

    if (!subsquareItem) {
      filteredPolkassemblyComments.push({
        ...polkaItem,
        replies: mergedReplies,
        comment_source: "polkassembly",
      });
      continue;
    }

    subsquareItem.replies = subsquareItem.replies || [];
    subsquareItem.replies.push(
      ...mergedReplies
        .filter((r) => r.comment_source !== "subsquare")
        .map((r) => ({
          ...r,
          comment_source:
            r.comment_source === "subsquare-reply-to-polkassembly-comment"
              ? "subsquare-reply-to-polkassembly-comment"
              : "polkassembly",
        })),
    );
    subsquareItem.replies.sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
    );
  }

  return [
    ...(filteredPolkassemblyComments ?? []),
    ...(newSubsquareComments ?? []),
  ].sort((a, b) => dayjs(a.createdAt).unix() - dayjs(b.createdAt).unix());
}

export function usePostCommentsData() {
  const comments = useComments();
  const chain = useChain();
  const post = usePost();
  const {
    loadingComments: isPolkassemblyCommentsLoading,
    comments: polkassemblyComments,
  } = usePolkassemblyPostData(post);
  const { polkassemblyCommentReplies, isPolkassemblyCommentRepliesLoading } =
    usePolkassemblyCommentRepliesContext();

  const shouldReadPolkassemblyComments =
    getShouldReadPolkassemblyComments(chain);

  const isLoading =
    isPolkassemblyCommentsLoading || isPolkassemblyCommentRepliesLoading;

  const commentsData = useMemo(() => {
    if (!shouldReadPolkassemblyComments || isLoading) return comments;
    return {
      ...comments,
      items: mergeComments(
        polkassemblyComments,
        comments.items,
        polkassemblyCommentReplies,
      ),
    };
  }, [
    comments,
    polkassemblyComments,
    shouldReadPolkassemblyComments,
    polkassemblyCommentReplies,
    isLoading,
  ]);

  return {
    commentsData,
    // Native comments are already rendered from SSR; Polkassembly data merges
    // when available and must not block the local comment list.
    loading: false,
  };
}

export function useIsUniversalPostComments() {
  const chain = useChain();
  const { isUniversal } = useCommentBehavior();
  const shouldReadPolkassemblyComments =
    getShouldReadPolkassemblyComments(chain);

  return shouldReadPolkassemblyComments && isUniversal;
}
