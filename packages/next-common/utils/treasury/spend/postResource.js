import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";

export default function createTreasurySpendPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getBreadcrumbs(post, { id } = {}) {
        return [
          { content: "Treasury" },
          { content: "Spends", path: config.listPath },
          { content: `#${post?.index ?? id}` },
        ];
      },
      getTitle: (post) => getPostTitleText(post?.title) || "--",
      getShareText: (post) =>
        getShare2SNStext({ title: getPostTitleText(post?.title) }),
      treasurySpend: { navigation: config.navigation },
    },
  };
}
