import { describe, expect, it, vi } from "vitest";
import reducer, {
  activeIssuanceSelector,
  setInactiveIssuance,
  setTotalIssuance,
} from "./chainSlice";

vi.mock("../../utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("../../utils/constants", () => ({ defaultBlockTime: 6000 }));

const initialState = {
  blockTime: 6000,
  latestHeight: null,
  convictionVotingLockPeriod: null,
  democracyLockPeriod: null,
  existentialDeposit: null,
  totalIssuance: 0,
  inactiveIssuance: 0,
};

describe("chain issuance", () => {
  it("stores total and inactive issuance on the chain state", () => {
    const state = reducer(
      reducer(initialState, setTotalIssuance("9007199254740993")),
      setInactiveIssuance("3"),
    );

    expect(state.totalIssuance).toBe("9007199254740993");
    expect(state.inactiveIssuance).toBe("3");
    expect(activeIssuanceSelector({ chain: state })).toBe("9007199254740990");
  });

  it("keeps active issuance exact when inactive issuance is larger", () => {
    const state = reducer(
      reducer(initialState, setTotalIssuance("10")),
      setInactiveIssuance("40"),
    );

    expect(activeIssuanceSelector({ chain: state })).toBe("-30");
  });
});
