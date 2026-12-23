import { usePostResource } from "next-common/context/post";

export default function usePostApiPath() {
  const apiPath = usePostResource()?.apiPath;
  if (!apiPath) {
    throw new Error("API path must be provided by the post resource");
  }
  return apiPath;
}
