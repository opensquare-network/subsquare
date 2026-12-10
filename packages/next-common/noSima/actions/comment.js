import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import nextApi, { backendApi } from "next-common/services/nextApi";
import { prettyHTML } from "next-common/utils/viewfuncs";
import { useCallback } from "react";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export function useGetComment() {
  return useCallback(async (comment) => {
    return await backendApi.fetch(`comments/${comment._id}`);
  }, []);
}

export function useUpdateOffChainComment() {
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, replyToComment, comment, content, contentType) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.patch(`comments/${comment._id}`, {
        content: contentType === "html" ? prettyHTML(content) : content,
        contentType,
      });
    },
    [ensureLogin],
  );
}

export function useCreateOffChainComment() {
  const apiPath = usePostApiPath();
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, content, contentType) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.post(
        `${apiPath}/${post._id}/comments`,
        {
          content: contentType === "html" ? prettyHTML(content) : content,
          contentType,
        },
        { credentials: "include" },
      );
    },
    [apiPath, ensureLogin],
  );
}

export function useCreateOffChainCommentReply() {
  const apiPath = usePostApiPath();
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, comment, content, contentType) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      return await nextApi.post(
        `${apiPath}/${post._id}/comments/${comment._id}/replies`,
        {
          content: contentType === "html" ? prettyHTML(content) : content,
          contentType,
        },
        { credentials: "include" },
      );
    },
    [apiPath, ensureLogin],
  );
}
