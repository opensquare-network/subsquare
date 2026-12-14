import { startCase } from "lodash-es";
import getPostTitleText from "next-common/utils/post/getPostTitleText";

export function getGov2ReferendumTitle(detail) {
  const title = getPostTitleText(detail?.title);
  if (title) {
    return title;
  }

  const trackName = detail?.onchainData?.trackInfo?.name;
  const parsedTrackName = startCase(trackName);
  return `[${parsedTrackName}] Referendum #${detail?.referendumIndex}`;
}
