import { startCase } from "lodash-es";
import getPostTitleText from "next-common/utils/post/getPostTitleText";

export default function getTreasuryProposalTitle(item) {
  const title = getPostTitleText(item?.title);
  if (title) {
    return title;
  }

  const trackName = item?.onchainData?.track?.name;
  if (trackName) {
    const parsedTrackName = startCase(trackName);
    return `[${parsedTrackName}] Referendum #${item?.onchainData?.gov2Referendum}`;
  }

  return `Untitled - treasury proposal #${item?.proposalIndex}`;
}
