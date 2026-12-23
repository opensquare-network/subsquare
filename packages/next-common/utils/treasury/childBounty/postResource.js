import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import { parseChildBountyId } from "next-common/utils/viewfuncs/treasury/childBounty";

export default function createChildBountyPostResource(config) {
  const { parent } = config;
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getPolkassemblyLink: config.getPolkassemblyLink,
      getBreadcrumbs(post, { id } = {}) {
        const route = parseChildBountyId(id);
        const parentId =
          post?.parentBountyId ??
          post?.onchainData?.parentBountyId ??
          route?.parentBountyId;
        return [
          { content: "Treasury" },
          { content: parent.listLabel, path: parent.listPath },
          parentId != null && {
            content: `#${parentId}`,
            path: `${parent.listPath}/${parentId}`,
          },
          { content: config.listLabel, path: config.listPath },
          { content: `#${post?.index ?? route?.index ?? id}` },
        ].filter(Boolean);
      },
      getTitle: (post) => getPostTitleText(post?.title) || "--",
      getShareText(post) {
        const share = config.shareLabel && {
          label: config.shareLabel,
          index: post.index,
        };
        return getShare2SNStext({ title: getPostTitleText(post.title) }, share);
      },
      childBounty: {
        papiPallet: config.papiPallet,
        hasSidebar: config.hasSidebar,
        finalStates: config.finalStates,
      },
    },
  };
}
