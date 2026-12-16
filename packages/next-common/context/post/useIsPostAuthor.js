import { useUser } from "../user";
import { usePost, usePostResource } from "./index";
import { useDetailType } from "../page";
import { isAddressInGroup, isSameAddress } from "next-common/utils";
import { detailPageCategory } from "next-common/utils/consts/business/category";

export function useIsPostAuthor() {
  const user = useUser();
  const post = usePost();
  const type = useDetailType();
  const isAuthor = usePostResource()?.capabilities?.isAuthor;
  if (!user || !post) return false;
  if (isAuthor) return isAuthor(post, user);
  if (type === detailPageCategory.FELLOWSHIP_APPLICATION) {
    return isSameAddress(post.proposer, user.address);
  }
  if (type === detailPageCategory.FELLOWSHIP_EVIDENCE) {
    return isSameAddress(post.who, user.address);
  }
  return isAddressInGroup(user.address, post.authors);
}
