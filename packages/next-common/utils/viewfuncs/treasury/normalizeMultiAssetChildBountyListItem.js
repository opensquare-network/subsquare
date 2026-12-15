import { getPostLastActivityAt } from "../postUpdatedTime";
import { getTitle } from "../../post";
import { multiAssetChildBountyBaseUrl } from "../../postBaseUrl";
import { getChildBountyDisplayIndex, getChildBountyIndex } from "./childBounty";

export default function normalizeMultiAssetChildBountyListItem(chain, item) {
  return {
    ...item,
    title: getTitle(item),
    index: getChildBountyDisplayIndex(item),
    address: item.proposer,
    status: item.state ?? "Unknown",
    time: getPostLastActivityAt(item),
    detailLink: `${multiAssetChildBountyBaseUrl}/${getChildBountyIndex(item)}`,
    value: item.onchainData?.value,
    assetKind: item.onchainData?.assetKind,
    parentIndex: item.parentBountyId,
  };
}
