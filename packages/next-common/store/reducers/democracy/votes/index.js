import { createSlice } from "@reduxjs/toolkit";
import { name } from "./consts";

const initialState = { allVotes: null, loading: false };

const democracyVotesSlice = createSlice({
  name,
  initialState,
  reducers: {
    setIndexedVotes(state, { payload }) {
      if (state.allVotes == null) state.allVotes = payload;
    },
    setAllVotes(state, { payload }) {
      state.allVotes = payload;
      state.loading = false;
    },
    setLoading(state, { payload }) {
      state.loading = payload;
    },
    clearVotes: () => initialState,
  },
});

export const { setAllVotes, setIndexedVotes, setLoading, clearVotes } =
  democracyVotesSlice.actions;
export default democracyVotesSlice.reducer;
