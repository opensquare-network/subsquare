import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import { useGetAddressVotesDataFn } from "./useAddressVotesData";

let type, state;
vi.mock("next-common/context/page", () => ({ useDetailType: () => type }));
vi.mock("react-redux", () => ({ useSelector: (selector) => selector(state) }));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));

function lookup(detailType, openGov = null, democracy = null) {
  type = detailType;
  state = {
    referendaVotes: { allVotes: openGov },
    democracyVotes: { allVotes: democracy },
  };
  let getVote;
  function Probe() {
    getVote = useGetAddressVotesDataFn();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return getVote;
}

const direct = { account: "alice", aye: true, isStandard: true, votes: 7 };
const delegation = {
  account: "bob",
  target: "alice",
  isDelegating: true,
  votes: 3,
  balance: 3,
};
const duplicate = { ...direct, votes: 4 };

it("prefers the first nested OpenGov vote and falls back to the first raw vote", () => {
  const getVote = lookup(detailPageCategory.GOV2_REFERENDUM, [
    direct,
    duplicate,
    delegation,
    { ...delegation, target: "someone" },
  ]);
  expect(getVote("alice")).toMatchObject({ votes: 7, totalVotes: "10" });
  expect(getVote("bob")).toBe(delegation);
  expect(getVote("unknown")).toBeUndefined();
});

it("uses the first raw Democracy vote even when both sources have votes", () => {
  const getVote = lookup(
    detailPageCategory.DEMOCRACY_REFERENDUM,
    [direct],
    [duplicate, direct, delegation],
  );
  expect(getVote("alice")).toBe(duplicate);
});

it.each([
  detailPageCategory.GOV2_REFERENDUM,
  detailPageCategory.DEMOCRACY_REFERENDUM,
])("handles unloaded votes on %s", (category) => {
  expect(lookup(category)("alice")).toBeUndefined();
});

it.each([
  detailPageCategory.FELLOWSHIP_REFERENDUM,
  detailPageCategory.AMBASSADOR_REFERENDUM,
  null,
])("does not borrow referendum votes on %s", (category) => {
  expect(lookup(category, [direct], [direct])("alice")).toBeNull();
});
