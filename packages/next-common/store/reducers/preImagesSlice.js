import { createSlice } from "@reduxjs/toolkit";
import { hasPreimagesGraphQL } from "next-common/utils/env/preimage";

const preImagesSlice = createSlice({
  name: "preImages",
  initialState: {
    trigger: 0,
  },
  reducers: {
    incTrigger(state, { payload }) {
      state.trigger += 1;
      state.hash = payload;
    },
  },
});

export const { incTrigger } = preImagesSlice.actions;

export const preImagesTriggerSelector = (state) => state.preImages.trigger;

export default preImagesSlice.reducer;

export const incPreImagesTrigger = (hash) => (dispatch) => {
  if (!hasPreimagesGraphQL()) {
    dispatch(incTrigger());
    return;
  }

  const target = /^0x[0-9a-f]{64}$/i.test(hash)
    ? hash.toLowerCase()
    : undefined;
  setTimeout(() => dispatch(incTrigger(target)), 5000);
  setTimeout(() => dispatch(incTrigger(target)), 6000);
  // Reconcile concurrent changes and the rest of the list after indexing.
  setTimeout(() => dispatch(incTrigger()), 9000);
};
