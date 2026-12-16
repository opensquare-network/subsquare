import { detailPageCategory } from "next-common/utils/consts/business/category";
import { isNumericId } from "next-common/utils/routeParams";

export const polkassemblyConfig = {
  detailType: detailPageCategory.PA_POST,
  apiPath: "polkassembly-discussions",
  validateId: isNumericId,
  list: { content: "Polkassembly", path: "/polkassembly/discussions" },
};
