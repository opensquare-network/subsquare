import { usePageProps } from "next-common/context/page";
import { usePost, usePostResource } from "next-common/context/post";

export default function useBreadcrumbs({ track } = {}) {
  const post = usePost();
  const { id } = usePageProps();
  const getBreadcrumbs = usePostResource()?.capabilities?.getBreadcrumbs;
  return getBreadcrumbs?.(post, { id, track }) ?? null;
}
