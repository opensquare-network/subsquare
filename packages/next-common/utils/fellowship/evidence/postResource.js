import { detailPageCategory } from "next-common/utils/consts/business/category";
import { isSameAddress } from "next-common/utils/isSameAddress";

export const evidenceResource = {
  apiPath: "fellowship/members",
  detailType: detailPageCategory.FELLOWSHIP_EVIDENCE,
  capabilities: {
    comments: { mode: "discussion" },
    isAuthor: (post, user) => isSameAddress(post?.who, user?.address),
  },
};
