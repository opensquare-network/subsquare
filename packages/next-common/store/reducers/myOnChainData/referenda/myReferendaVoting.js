import { createSelector, createSlice } from "@reduxjs/toolkit";

const name = "myReferendaVoting";

const myReferendaVotingSlice = createSlice({
  name,
  initialState: {
    voting: [],
    priors: [],
    votingStatus: "idle",
    classLocks: [],
    locksStatus: "idle",
    trigger: 0,
  },
  reducers: {
    setVotingState(state, { payload }) {
      state.votingStatus = payload.status;
      state.voting = payload.voting ?? [];
      state.priors = payload.priors ?? [];
    },
    setClassLocksState(state, { payload }) {
      state.locksStatus = payload.status;
      state.classLocks = payload.classLocks ?? [];
    },
    incTrigger(state) {
      state.trigger += 1;
    },
  },
});

export const {
  setVotingState,
  setClassLocksState,
  incTrigger: incMyReferendaVotesTrigger,
} = myReferendaVotingSlice.actions;

export const myReferendaVotingSelector = (state) => state[name].voting;
export const myReferendaTrackLocksSelector = (state) => state[name].classLocks;
export const votingStatusSelector = (state) => state[name].votingStatus;
export const isLoadingReferendaVotingSelector = (state) =>
  votingStatusSelector(state) === "loading";
export const classLocksStatusSelector = (state) => state[name].locksStatus;
export const isLoadingClassLocksSelector = (state) =>
  state[name].locksStatus === "loading";
export const referendaSummaryFailedSelector = (state) =>
  votingStatusSelector(state) === "partial" ||
  votingStatusSelector(state) === "error" ||
  state[name].locksStatus === "error";
export const referendaLocksReadySelector = (state) =>
  ["ready", "postsFailed"].includes(votingStatusSelector(state)) &&
  classLocksStatusSelector(state) === "ready";
export const myReferendaVotesTriggerSelector = (state) => state[name].trigger;
export const myReferendaPriorLocksSelector = (state) => state[name].priors;

export const isLoadingReferendaSummarySelector = createSelector(
  isLoadingReferendaVotingSelector,
  isLoadingClassLocksSelector,
  (isLoadingReferendaVoting, isLoadingClassLocks) => {
    return isLoadingReferendaVoting || isLoadingClassLocks;
  },
);

export default myReferendaVotingSlice.reducer;
