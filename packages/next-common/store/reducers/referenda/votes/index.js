import { createSlice } from "@reduxjs/toolkit";
import { name } from "./consts";

const referendaVotesSlice = createSlice({
  name,
  initialState: {
    allVotes: null,
    loading: false,
    failed: false,
  },
  reducers: {
    setAllVotes(state, { payload }) {
      state.allVotes = payload;
      state.failed = false;
    },
    setLoading(state, { payload }) {
      state.loading = payload;
      if (payload) state.failed = false;
    },
    votesLoadFailed(state) {
      state.loading = false;
      state.failed = true;
    },
  },
});

export const { setAllVotes, setLoading, votesLoadFailed } =
  referendaVotesSlice.actions;

export const clearVotes = () => async (dispatch) => {
  dispatch(setAllVotes(null));
};

export default referendaVotesSlice.reducer;
