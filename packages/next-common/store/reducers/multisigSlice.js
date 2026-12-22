import { createSlice, nanoid } from "@reduxjs/toolkit";
import { newErrorToast } from "./toastSlice";
import fetchMultisigs, {
  fetchMultisigsCount,
} from "next-common/services/multisig";

const initialState = {
  owner: null,
  page: 1,
  pageSize: 15,
  myMultisigs: null,
  myMultisigsCount: null,
  listRequest: null,
  countRequest: null,
  listFailed: false,
};

function matches(owner, chain, address) {
  return !!owner && owner.chain === chain && owner.address === address;
}

const multisigSlice = createSlice({
  name: "multisig",
  initialState,
  reducers: {
    clearMyMultisigsData: () => initialState,
    started(state, { payload }) {
      const { chain, address, request, id, page, pageSize } = payload;
      if (!matches(state.owner, chain, address)) {
        Object.assign(state, initialState, { owner: { chain, address } });
      }
      state[request] = id;
      if (request === "listRequest") {
        state.page = page;
        state.pageSize = pageSize;
        state.listFailed = false;
      }
    },
    finished(state, { payload: { request, data } }) {
      state[request] = null;
      if (request === "listRequest") {
        state.listFailed = !data;
        if (data) state.myMultisigs = data;
      } else if (data != null) {
        state.myMultisigsCount = data;
      }
    },
  },
});

export default multisigSlice.reducer;
export const { clearMyMultisigsData } = multisigSlice.actions;
const { started, finished } = multisigSlice.actions;

// Hide a previous account immediately, before the next effect starts a read.
export function selectMultisig(state, chain, address) {
  // Coretime and People render the shared layout with only common reducers.
  return matches(state.multisig?.owner, chain, address)
    ? state.multisig
    : initialState;
}

export function myMultisigsSelector(state, chain, address) {
  const { myMultisigs, page, pageSize } = selectMultisig(state, chain, address);
  return myMultisigs?.page === page && myMultisigs.pageSize === pageSize
    ? myMultisigs
    : null;
}
export const myMultisigsCountSelector = (state, chain, address) =>
  selectMultisig(state, chain, address).myMultisigsCount;

function fetchCurrent({ chain, address, request, page, pageSize, signal }) {
  return async (dispatch, getState) => {
    if (!chain || !address || signal?.aborted || !getState().multisig) return;
    const id = nanoid();
    dispatch(started({ chain, address, request, id, page, pageSize }));
    const isList = request === "listRequest";
    try {
      const { result, error } = isList
        ? await fetchMultisigs(chain, address, page, pageSize, signal)
        : await fetchMultisigsCount(chain, address, signal);
      if (getState().multisig[request] !== id) return;
      const failure = error || result?.errors?.[0];
      const data = result?.data?.multisigs;
      if (
        failure ||
        !Number.isInteger(data?.total) ||
        (isList && !Array.isArray(data.multisigs))
      ) {
        throw new Error(failure?.message || "Failed to load multisigs");
      }
      dispatch(
        finished({
          request,
          data: isList
            ? { page, pageSize, total: data.total, items: data.multisigs }
            : data.total,
        }),
      );
    } catch (error) {
      if (getState().multisig[request] !== id) return;
      dispatch(finished({ request }));
      dispatch(newErrorToast(error?.message || "Failed to load multisigs"));
    }
  };
}

export const fetchMyMultisigs = (
  chain,
  address,
  page = 1,
  pageSize = 15,
  signal,
) =>
  fetchCurrent({
    chain,
    address,
    page,
    pageSize,
    request: "listRequest",
    signal,
  });
export const fetchMyMultisigsCount = (chain, address, signal) =>
  fetchCurrent({ chain, address, request: "countRequest", signal });
