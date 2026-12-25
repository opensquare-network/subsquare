import { createSlice } from "@reduxjs/toolkit";
import BigNumber from "bignumber.js";
import { defaultBlockTime } from "../../utils/constants";
import getChainSettings from "../../utils/consts/settings";

const chain = process.env.NEXT_PUBLIC_CHAIN;

const chainSlice = createSlice({
  name: "chain",
  initialState: {
    blockTime: getChainSettings(chain).blockTime || defaultBlockTime,
    latestHeight: null,
    convictionVotingLockPeriod: null,
    democracyLockPeriod: null,
    existentialDeposit: null,
    totalIssuance: 0,
    inactiveIssuance: 0,
  },
  reducers: {
    setBlockTime(state, { payload }) {
      state.blockTime = payload;
    },
    setLatestHeight(state, { payload }) {
      state.latestHeight = payload || 0;
    },
    setConvictionVotingLockPeriod(state, { payload }) {
      state.convictionVotingLockPeriod = payload;
    },
    setDemocracyLockPeriod(state, { payload }) {
      state.democracyLockPeriod = payload;
    },
    setExistentialDeposit(state, { payload }) {
      state.existentialDeposit = payload;
    },
    setTotalIssuance(state, { payload }) {
      state.totalIssuance = payload;
    },
    setInactiveIssuance(state, { payload }) {
      state.inactiveIssuance = payload;
    },
  },
});

export const {
  setBlockTime,
  setLatestHeight,
  setConvictionVotingLockPeriod,
  setDemocracyLockPeriod,
  setExistentialDeposit,
  setTotalIssuance,
  setInactiveIssuance,
} = chainSlice.actions;

export const blockTimeSelector = (state) => state.chain.blockTime;
export const latestHeightSelector = (state) => state.chain.latestHeight;
export const convictionVotingLockPeriodSelector = (state) =>
  state.chain.convictionVotingLockPeriod;
export const democracyLockPeriodSelector = (state) =>
  state.chain.democracyLockPeriod;
export const existentialDepositSelector = (state) =>
  state.chain.existentialDeposit;
export const totalIssuanceSelector = (state) => state.chain.totalIssuance;
export const inactiveIssuanceSelector = (state) => state.chain.inactiveIssuance;
export const activeIssuanceSelector = (state) => {
  const { totalIssuance, inactiveIssuance } = state.chain;
  return new BigNumber(totalIssuance).minus(inactiveIssuance).toString();
};

export default chainSlice.reducer;
