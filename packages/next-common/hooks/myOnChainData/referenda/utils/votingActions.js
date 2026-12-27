import BigNumber from "bignumber.js";
import getTrackRequiredLock from "./getTrackRequiredLock";

export function getVoteExpiredReferendaByTrack(
  voting,
  latestHeight,
  lockingPeriod,
) {
  const { isDelegating, votes = [] } = voting;
  if (isDelegating) {
    return [];
  }

  return votes.reduce((result, voteItem) => {
    const { vote, referendumInfo, referendumIndex, trackId } = voteItem;

    const item = { trackId, referendumIndex };
    if (!referendumInfo) {
      return [...result, item];
    } else if (referendumInfo.ongoing) {
      return result;
    }

    const { rejected, approved } = referendumInfo;
    if (!rejected && !approved) {
      return [...result, item];
    }

    const end = (approved || rejected)[0];
    const { isStandard, aye, conviction } = vote;
    if (!isStandard) {
      return [...result, item];
    }

    if ((approved && aye) || (rejected && !aye)) {
      const periodsArr = [0, 1, 2, 4, 8, 16, 32];
      const expiredAt = periodsArr[conviction] * lockingPeriod + end;
      return latestHeight >= expiredAt ? [...result, item] : result;
    }

    return [...result, item];
  }, []);
}

export function shouldUnlockTrack(trackData, latestHeight, lockingPeriod) {
  const { trackLock, voting } = trackData;
  if (!voting) {
    return true;
  }

  const requiredLock = getTrackRequiredLock(
    voting,
    latestHeight,
    lockingPeriod,
  );
  return new BigNumber(trackLock).gt(requiredLock);
}
