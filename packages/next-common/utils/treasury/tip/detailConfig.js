import { tipBaseUrl } from "next-common/utils/postBaseUrl";
import { isTipId } from "./id";

export const tipDetailConfig = {
  apiPath: "treasury/tips",
  listPath: tipBaseUrl,
  validateId: isTipId,
  pallet: "tips",
  storage: "tips",
};
