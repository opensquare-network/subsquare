import { createSelector, createSlice } from "@reduxjs/toolkit";

const name = "myDemocracyVoting";

const myDemocracyVotingSlice = createSlice({
  name,
  initialState: { voting: null, status: "idle" },
  reducers: {
    setVotingResult(state, { payload }) {
      state.status = payload.status;
      state.voting = payload.voting ?? null;
    },
  },
});

export const { setVotingResult } = myDemocracyVotingSlice.actions;

export const myDemocracyVotingSelector = (state) => state[name].voting;
export const democracyVotingStatusSelector = (state) => state[name].status;
export const democracyDetailsReadySelector = (state) =>
  ["ready", "postsFailed"].includes(democracyVotingStatusSelector(state));

export const isMyDemocracyDelegatingSelector = createSelector(
  myDemocracyVotingSelector,
  (voting) => !!voting?.isDelegating,
);

export default myDemocracyVotingSlice.reducer;
