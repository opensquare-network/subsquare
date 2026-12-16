import { detailPageCategory } from "next-common/utils/consts/business/category";
import { anyOf, isNumericId, isObjectId } from "next-common/utils/routeParams";

const apiPath = "fellowship/applications";
const listPath = `/${apiPath}`;
const validateId = anyOf(isNumericId, isObjectId);

export const applicationConfig = {
  detailType: detailPageCategory.FELLOWSHIP_APPLICATION,
  apiPath,
  listPath,
  validateId,
  breadcrumbs: [
    { path: "/fellowship", content: "Fellowship" },
    { path: listPath, content: "Applications" },
  ],
};

export function getApplicationId(post) {
  if (post?.applicationUid != null && isNumericId(post.applicationUid)) {
    return String(post.applicationUid);
  }
  return isObjectId(post?._id) ? post._id : null;
}
