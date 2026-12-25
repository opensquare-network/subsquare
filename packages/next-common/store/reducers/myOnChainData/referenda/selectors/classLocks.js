import BigNumber from "bignumber.js";
import { createSelector } from "@reduxjs/toolkit";
import { myReferendaTrackLocksSelector } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";

export const maxTracksLockSelector = createSelector(
  myReferendaTrackLocksSelector,
  (trackLocks) => {
    return BigNumber.max(
      0,
      ...trackLocks.map((item) => item.locked),
    ).toString();
  },
);
