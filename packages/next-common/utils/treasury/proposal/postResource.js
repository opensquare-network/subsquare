import { getShare2SNStext } from "next-common/utils/post/share";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import getTreasuryProposalTitle from "next-common/utils/viewfuncs/treasury/getTreasuryProposalTitle";
import getTreasuryProposalBreadcrumbs from "./breadcrumbs";

export default function createTreasuryProposalPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getPolkassemblyLink: config.getPolkassemblyLink,
      getBreadcrumbs(post, options) {
        return getTreasuryProposalBreadcrumbs(config, post, options);
      },
      getTitle(post) {
        if (!post) return "--";
        return config.useProposalTitleFallback
          ? getTreasuryProposalTitle(post)
          : getPostTitleText(post.title) || "--";
      },
      getShareText(post) {
        const share = config.shareLabel && {
          label: config.shareLabel,
          index: post.proposalIndex,
        };
        return getShare2SNStext({ title: getPostTitleText(post.title) }, share);
      },
      treasuryProposal: {
        navigation: config.navigation,
        motionBasePath: config.motionBasePath,
        stopOnApproval: config.stopOnApproval,
      },
    },
  };
}
