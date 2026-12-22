import { createSelector, createSlice } from "@reduxjs/toolkit";

const name = "myReferendaVoting";

const myReferendaVotingSlice = createSlice({
  name,
  initialState: {
    voting: [],
    priors: [],
    delegations: [],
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
      state.delegations = payload.delegations ?? [];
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
export const isLoadingClassLocksSelector = (state) =>
  state[name].locksStatus === "loading";
export const referendaSummaryFailedSelector = (state) =>
  votingStatusSelector(state) === "error" ||
  state[name].locksStatus === "error";
export const myReferendaVotesTriggerSelector = (state) => state[name].trigger;
export const myReferendaPriorLocksSelector = (state) => state[name].priors;
export const myReferendaDelegationsSelector = (state) =>
  state[name].delegations;

export const isLoadingReferendaSummarySelector = createSelector(
  isLoadingReferendaVotingSelector,
  isLoadingClassLocksSelector,
  (isLoadingReferendaVoting, isLoadingClassLocks) => {
    return isLoadingReferendaVoting || isLoadingClassLocks;
  },
);

export default myReferendaVotingSlice.reducer;
