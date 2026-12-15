import BigNumber from "bignumber.js";
import compareRationals from "../../../../utils/democracy/rational";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";

export default function useIsDemocracyPassing() {
  const {
    status: { threshold, tally },
    voteFinished,
    electorate,
  } = useDemocracyReferendum();
  if (voteFinished || !threshold || !tally) return null;

  const ayes = new BigNumber(tally.ayes);
  const nays = new BigNumber(tally.nays);
  if (!ayes.isFinite() || !nays.isFinite()) return null;

  if (threshold.toLowerCase() === "simplemajority") {
    return ayes.gt(nays);
  }

  const turnout = new BigNumber(tally.turnout);
  const sqrtTurnout = turnout.sqrt();
  const sqrtElectorate = new BigNumber(electorate).sqrt();

  if (
    !sqrtTurnout.isFinite() ||
    !sqrtElectorate.isFinite() ||
    sqrtElectorate.isZero()
  )
    return null;
  if (sqrtTurnout.isZero()) {
    return false;
  }

  if (threshold.toLowerCase() === "supermajorityapprove") {
    return compareRationals(nays, sqrtTurnout, ayes, sqrtElectorate);
  } else if (threshold.toLowerCase() === "supermajorityagainst") {
    return compareRationals(nays, sqrtElectorate, ayes, sqrtTurnout);
  }

  return false;
}
