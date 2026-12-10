import { usePageProperties } from "next-common/context/page";
import { usePostResource } from "next-common/context/post";
import resolvePostApiPath from "./resolvePostApiPath";

export default function usePostApiPath() {
  const resource = usePostResource();
  const { type } = usePageProperties();

  return resolvePostApiPath(resource, type);
}
