import { detailPageCategory } from "next-common/utils/consts/business/category";
import { tipBaseUrl } from "next-common/utils/postBaseUrl";
import { isTipId } from "./id";

export const tipDetailConfig = {
  detailType: detailPageCategory.TREASURY_TIP,
  apiPath: "treasury/tips",
  listPath: tipBaseUrl,
  validateId: isTipId,
  pallet: "tips",
  storage: "tips",
};
