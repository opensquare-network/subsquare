import { useCallback } from "react";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import nextApi from "next-common/services/nextApi";

export function useOffChainCommentCancelDownVote() {
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, comment) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.delete(`comments/${comment._id}/reaction`);
    },
    [ensureLogin],
  );
}
