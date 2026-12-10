import { useCallback } from "react";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import nextApi from "next-common/services/nextApi";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export function useOffChainPostCancelUpVote() {
  const { ensureLogin } = useEnsureLogin();
  const apiPath = usePostApiPath();

  return useCallback(
    async (post) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.delete(`${apiPath}/${post._id}/reaction`);
    },
    [apiPath, ensureLogin],
  );
}

export function useOffChainCommentCancelUpVote() {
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
