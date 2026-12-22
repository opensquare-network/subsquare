import { setClassLocksState } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import createReferendaHook from "./createReferendaHook";

async function subscribe({ api, address, isCurrent, publish, fail }) {
  return api.query.convictionVoting.classLocksFor(address, (rawLocks) => {
    if (!isCurrent()) return;
    try {
      const classLocks = rawLocks.map(([track, amount]) => ({
        trackId: track.toNumber(),
        locked: amount.toString(),
      }));
      publish({ classLocks });
    } catch {
      fail();
    }
  });
}

export default createReferendaHook(setClassLocksState, subscribe);
