import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { expect, it, vi } from "vitest";
import chain, {
  setInactiveIssuance,
  setTotalIssuance,
} from "next-common/store/reducers/chainSlice";
import { useOnchainData } from "next-common/context/post";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import useReferendaIssuance from "./useReferendaIssuance";

vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/utils/constants", () => ({ defaultBlockTime: 6000 }));
vi.mock("next-common/context/post", () => ({ useOnchainData: vi.fn() }));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({ default: vi.fn() }),
);

function Reader() {
  return useReferendaIssuance();
}

function read({ finishedHeight, electorate, total, inactive }) {
  useOnchainData.mockReturnValue({ tally: { electorate } });
  useReferendumVotingFinishHeight.mockReturnValue(finishedHeight);
  const store = configureStore({ reducer: { chain } });
  store.dispatch(setTotalIssuance(total));
  store.dispatch(setInactiveIssuance(inactive));
  return renderToStaticMarkup(
    <Provider store={store}>
      <Reader />
    </Provider>,
  );
}

it("keeps the scanned electorate for a finished referendum", () => {
  expect(
    read({
      finishedHeight: 100,
      electorate: "75",
      total: "100",
      inactive: "40",
    }),
  ).toBe("75");
});

it("never substitutes live issuance for a missing historical electorate", () => {
  expect(read({ finishedHeight: 100, total: "100", inactive: "40" })).toBe("");
});

it("uses the scanned electorate before active issuance for an ongoing referendum", () => {
  expect(read({ electorate: "75", total: "100", inactive: "40" })).toBe("75");
});

it("falls back to the current active issuance while voting", () => {
  expect(read({ total: "9007199254740993", inactive: "3" })).toBe(
    "9007199254740990",
  );
});
