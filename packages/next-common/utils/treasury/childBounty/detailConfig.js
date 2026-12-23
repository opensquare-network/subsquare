import {
  childBountyBaseUrl,
  multiAssetChildBountyBaseUrl,
} from "next-common/utils/postBaseUrl";
import { getBountyDetailConfig } from "../bounty/detailConfig";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";

const configs = {
  childBounties: {
    apiPath: "treasury/child-bounties",
    getPolkassemblyLink: createPolkassemblyLink(
      "child_bounty",
      (post) => post.index,
    ),
    listLabel: "Child Bounties",
    listPath: childBountyBaseUrl,
    parent: getBountyDetailConfig("bounties"),
    loadParent: false,
    shareLabel: "Child bounty",
    papiPallet: "ChildBounties",
    hasSidebar: (data) =>
      !!data?.address ||
      ["PendingPayout", "Claimed"].includes(data?.state?.state),
    finalStates: ["Rejected", "Canceled", "Claimed", "Removed"],
  },
  multiAssetBounties: {
    apiPath: "treasury/multi-asset-child-bounties",
    listLabel: "Multi-Asset Child Bounties",
    listPath: multiAssetChildBountyBaseUrl,
    parent: getBountyDetailConfig("multiAssetBounties"),
    loadParent: true,
    shareLabel: null,
    papiPallet: "MultiAssetBounties",
    hasSidebar: (data) =>
      !!(data?.address || data?.curator || data?.beneficiary),
    // Paid and Canceled may both be pending payment confirmation. Wait for isFinal.
    finalStates: [],
  },
};

export function getChildBountyDetailConfig(pallet) {
  if (!Object.hasOwn(configs, pallet)) {
    throw new Error(`Unknown child bounty pallet: ${pallet}`);
  }
  return configs[pallet];
}
