import { detailPageCategory } from "next-common/utils/consts/business/category";
import {
  bountyBaseUrl,
  multiAssetBountyBaseUrl,
} from "next-common/utils/postBaseUrl";

const configs = {
  bounties: {
    detailType: detailPageCategory.TREASURY_BOUNTY,
    apiPath: "treasury/bounties",
    childPath: "child-bounties",
    listLabel: "Bounties",
    listPath: bountyBaseUrl,
    shareLabel: "Bounty",
    hasAppendants: true,
    papiPallet: "Bounties",
    getCurator({ meta }) {
      const status = Object.values(meta?.status ?? {});
      return status.find((item) => item?.curator)?.curator ?? null;
    },
    finalStates: [
      "Rejected",
      "Canceled",
      "Claimed",
      "Removed",
      "BountyRejected",
      "BountyCanceled",
      "BountyClaimed",
    ],
  },
  multiAssetBounties: {
    detailType: detailPageCategory.MULTI_ASSET_BOUNTY,
    apiPath: "treasury/multi-asset-bounties",
    childPath: "multi-asset-child-bounties",
    listLabel: "Multi-Asset Bounties",
    listPath: multiAssetBountyBaseUrl,
    shareLabel: null,
    hasAppendants: false,
    papiPallet: "MultiAssetBounties",
    getCurator: ({ curator }) => curator ?? null,
    // Canceled starts the refund. Only isFinal confirms it was processed.
    finalStates: ["Paid"],
  },
};

export function getBountyDetailConfig(pallet) {
  if (!Object.hasOwn(configs, pallet)) {
    throw new Error(`Unknown bounty pallet: ${pallet}`);
  }
  return configs[pallet];
}
