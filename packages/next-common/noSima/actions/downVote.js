import { useCallback } from "react";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import nextApi from "next-common/services/nextApi";

export function useOffChainCommentDownVote() {
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, comment) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.put(`comments/${comment._id}/reaction`, {
        reaction: 0,
      });
    },
    [ensureLogin],
  );
}
