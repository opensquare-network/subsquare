import { useCallback } from "react";
import nextApi from "next-common/services/nextApi";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import usePostApiPath from "next-common/context/post/usePostApiPath";

export function useOffChainProvideContext() {
  const apiPath = usePostApiPath();
  const { ensureLogin } = useEnsureLogin();

  return useCallback(
    async (post, { title, content, contentType, bannerCid, labels }) => {
      if (!(await ensureLogin())) {
        throw new Error("Cancelled");
      }

      const url = `${apiPath}/${post._id}`;
      return await nextApi.patch(url, {
        title,
        content,
        contentType,
        bannerCid,
        labels,
      });
    },
    [apiPath, ensureLogin],
  );
}
