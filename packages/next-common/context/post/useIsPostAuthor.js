import { useUser } from "../user";
import { usePost, usePostResource } from "./index";
import { isAddressInGroup } from "next-common/utils";

export function useIsPostAuthor() {
  const user = useUser();
  const post = usePost();
  const isAuthor = usePostResource()?.capabilities?.isAuthor;
  if (!user || !post) return false;
  if (isAuthor) return isAuthor(post, user);
  return isAddressInGroup(user.address, post.authors);
}
