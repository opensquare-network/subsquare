import { getMotionId } from "../../motion";
import { getPostLastActivityAt } from "../postUpdatedTime";
import { getTitle } from "../../post";
import { techCommMotionBaseUrl } from "../../postBaseUrl";

export default function normalizeTechCommMotionListItem(chain, item) {
  return {
    ...item,
    title: getTitle(item),
    address: item.proposer,
    status: item?.state ?? "Unknown",
    detailLink: `${techCommMotionBaseUrl}/${getMotionId(item)}`,
    time: getPostLastActivityAt(item),
    isDemocracy: item?.onchainData?.externalProposals?.length > 0,
  };
}
