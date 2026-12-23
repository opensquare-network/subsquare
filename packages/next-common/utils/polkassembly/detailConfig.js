import { isNumericId } from "next-common/utils/routeParams";

export const polkassemblyConfig = {
  apiPath: "polkassembly-discussions",
  validateId: isNumericId,
  list: { content: "Polkassembly", path: "/polkassembly/discussions" },
};
