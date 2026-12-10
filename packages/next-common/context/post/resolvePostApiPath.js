import { detailPageCategory } from "next-common/utils/consts/business/category";
import toApiType from "next-common/utils/viewfuncs/toApiType";

export default function resolvePostApiPath(resource, detailType) {
  if (resource?.apiPath) {
    return resource.apiPath;
  }

  if (!Object.values(detailPageCategory).includes(detailType)) {
    throw new Error(`Unknown detail page type: ${detailType}`);
  }

  return toApiType(detailType);
}
