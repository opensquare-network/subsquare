// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TreasuryProvider } from "next-common/context/treasury";
import { useContextPapi } from "next-common/context/papi";
import useSubTreasurySpend from "./useSubTreasurySpend";
import treasuryPallets from "next-common/utils/treasury/pallets";

vi.mock("next-common/context/papi", () => ({ useContextPapi: vi.fn() }));

function Status({ index }) {
  const { spend, loading } = useSubTreasurySpend(index);
  return <span>{loading ? "loading" : spend?.amount ?? "unavailable"}</span>;
}

let root, container;
function render(pallet, index) {
  act(() =>
    root.render(
      <TreasuryProvider pallet={pallet}>
        <Status index={index} />
      </TreasuryProvider>,
    ),
  );
}

function storage() {
  const unsubscribe = vi.fn();
  let listener;
  const watchValue = vi.fn(() => ({
    subscribe(observer) {
      listener = observer;
      return { unsubscribe };
    },
  }));
  return {
    watchValue,
    unsubscribe,
    emit: (value) => act(() => listener.next({ value })),
    fail: () => act(() => listener.error(new Error("Unavailable"))),
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("watches spend zero at the best block and clears the result on storage removal", () => {
  const spends = storage();
  useContextPapi.mockReturnValue({
    api: { query: { Treasury: { Spends: spends } } },
    checkPallet: () => true,
  });
  render(treasuryPallets.standard, 0);
  expect(spends.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  expect(container.textContent).toBe("loading");
  spends.emit({ amount: "100" });
  expect(container.textContent).toBe("100");
  spends.emit(undefined);
  expect(container.textContent).toBe("unavailable");
});

it("discards the old result when changing index or pallet and clears it on errors", () => {
  const regular = storage(),
    fellowship = storage();
  const checkPallet = vi.fn(() => true);
  useContextPapi.mockReturnValue({
    api: {
      query: {
        Treasury: { Spends: regular },
        FellowshipTreasury: { Spends: fellowship },
      },
    },
    checkPallet,
  });
  render(treasuryPallets.standard, 1);
  regular.emit({ amount: "100" });
  render(treasuryPallets.standard, 2);
  expect(regular.unsubscribe).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("loading");
  regular.emit({ amount: "200" });
  render(treasuryPallets.fellowship, 2);
  expect(regular.unsubscribe).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("loading");
  expect(checkPallet).toHaveBeenCalledWith("FellowshipTreasury", "Spends");
  expect(fellowship.watchValue).toHaveBeenCalledWith(2, { at: "best" });
  fellowship.emit({ amount: "300" });
  expect(container.textContent).toBe("300");
  fellowship.fail();
  expect(container.textContent).toBe("unavailable");
});

it("does not watch missing storage or a missing spend ID", () => {
  const spends = storage();
  const checkPallet = vi.fn(() => false);
  useContextPapi.mockReturnValue({
    api: { query: { Treasury: { Spends: spends } } },
    checkPallet,
  });
  render(treasuryPallets.standard, 0);
  expect(container.textContent).toBe("unavailable");
  checkPallet.mockReturnValue(true);
  render(treasuryPallets.standard, null);
  expect(spends.watchValue).not.toHaveBeenCalled();
});
