import { describe, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import reducer, {
  activeIssuanceSelector,
  inactiveIssuanceSelector,
  setInactiveIssuance,
  setTotalIssuance,
  totalIssuanceSelector,
} from "./chainSlice";

vi.mock("../../utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("../../utils/constants", () => ({ defaultBlockTime: 6000 }));

describe("chain issuance", () => {
  it("starts at zero when the app preloads only the block time", () => {
    const store = configureStore({
      reducer: { chain: reducer },
      preloadedState: { chain: { blockTime: 12000 } },
    });
    expect(activeIssuanceSelector(store.getState())).toBe("0");
    expect(totalIssuanceSelector(store.getState())).toBe(0);
    expect(inactiveIssuanceSelector(store.getState())).toBe(0);
    store.dispatch(setTotalIssuance("100"));
    expect(activeIssuanceSelector(store.getState())).toBe("100");
    store.dispatch(setInactiveIssuance("40"));
    expect(activeIssuanceSelector(store.getState())).toBe("60");
  });

  it("stores total and inactive issuance on the chain state", () => {
    const state = reducer(
      reducer(undefined, setTotalIssuance("9007199254740993")),
      setInactiveIssuance("3"),
    );

    expect(totalIssuanceSelector({ chain: state })).toBe("9007199254740993");
    expect(inactiveIssuanceSelector({ chain: state })).toBe("3");
    expect(activeIssuanceSelector({ chain: state })).toBe("9007199254740990");
  });

  it("preserves signed differences when inactive issuance arrives first", () => {
    const chain = reducer({ blockTime: 6000 }, setInactiveIssuance("40"));
    expect(activeIssuanceSelector({ chain })).toBe("-40");
    const updated = reducer(chain, setTotalIssuance("10"));
    expect(activeIssuanceSelector({ chain: updated })).toBe("-30");
  });
});
