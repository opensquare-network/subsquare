import { isSameAddress } from "next-common/utils/isSameAddress";

export const evidenceResource = {
  apiPath: "fellowship/members",
  capabilities: {
    comments: { mode: "discussion" },
    isAuthor: (post, user) => isSameAddress(post?.who, user?.address),
  },
};
