// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { useChain } from "next-common/context/chain";
import { useOnchainData } from "next-common/context/post";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import useCollectiveMotionVotes, { useVotesFromDb } from "./useCollectiveVotes";

vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/context/collective", () => ({
  useCollectivePallet: () => "council",
}));
vi.mock("next-common/context/post", () => ({ useOnchainData: vi.fn() }));
vi.mock("next-common/hooks/common/useSubStorage", () => ({ default: vi.fn() }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => null,
}));
let root, votes;
function Historical() {
  votes = useVotesFromDb();
  return null;
}
function Live() {
  votes = useCollectiveMotionVotes();
  return null;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
const timeline = [
  { method: "Proposed", args: { proposer: "Alice" } },
  { method: "Voted", args: { voter: "Bob", approve: false } },
];

it.each([
  ["kusama", 344, true],
  ["kusama", 345, false],
  ["polkadot", 107, true],
  ["polkadot", 108, false],
])(
  "handles historical proposer votes for %s motion %i",
  (chain, index, implicit) => {
    useChain.mockReturnValue(chain);
    useOnchainData.mockReturnValue({ index, timeline, isFinal: true });
    act(() => root.render(<Historical />));
    expect(votes).toEqual(
      implicit
        ? [
            ["Alice", true],
            ["Bob", false],
          ]
        : [["Bob", false]],
    );
    expect(useSubStorage).not.toHaveBeenCalled();
  },
);
it("prefers an archived voting snapshot over timeline reconstruction", () => {
  useOnchainData.mockReturnValue({
    timeline,
    state: "Executed",
    voting: { ayes: ["Bob"], nays: [] },
  });
  act(() => root.render(<Historical />));
  expect(votes).toEqual([["Bob", true]]);
});
it("does not retain overwritten votes when the live entry disappears", () => {
  useOnchainData.mockReturnValue({ timeline, hash: "0xabc" });
  useSubStorage
    .mockReturnValueOnce({ result: { toJSON: () => ({ ayes: ["Bob"] }) } })
    .mockReturnValue({});
  act(() => root.render(<Live />));
  expect(votes).toEqual([["Bob", true]]);
  act(() => root.render(<Live />));
  expect(votes).toEqual([["Bob", false]]);
});
