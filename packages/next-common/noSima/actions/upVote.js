import { useCallback } from "react";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import nextApi from "next-common/services/nextApi";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export function useOffChainPostUpVote() {
  const { ensureLogin } = useEnsureLogin();
  const apiPath = usePostApiPath();

  return useCallback(
    async (post) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.put(
        `${apiPath}/${post._id}/reaction`,
        { reaction: 1 },
        { credentials: "include" },
      );
    },
    [apiPath, ensureLogin],
  );
}

export function useOffChainCommentUpVote() {
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, comment) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await await nextApi.put(`comments/${comment._id}/reaction`, {
        reaction: 1,
      });
    },
    [ensureLogin],
  );
}
