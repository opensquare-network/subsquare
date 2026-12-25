import { expect, it } from "vitest";
import { classifyVoteCalls } from "./classifyVoteCalls";

it("keeps standard calls intact and preserves the order of each group", () => {
  const aye = {
    isStandard: true,
    vote: { vote: { isAye: true, conviction: 3 } },
  };
  const nay = {
    isStandard: true,
    vote: { vote: { isAye: false, conviction: 1 } },
  };
  const split = { voter: "Alice", isSplit: true, vote: { aye: "0", nay: "5" } };
  const { allAye, allNay, allAbstain } = classifyVoteCalls([aye, split, nay]);

  expect(allAye).toEqual([
    aye,
    { ...split, vote: { balance: "0", vote: { conviction: 0 } } },
  ]);
  expect(allNay).toEqual([
    { ...split, vote: { balance: "5", vote: { conviction: 0 } } },
    nay,
  ]);
  expect(allAbstain).toEqual([]);
});

it("splits abstentions without mutating the input or rounding balances", () => {
  const vote = Object.freeze({
    aye: "6",
    nay: "2",
    abstain: "9007199254740993",
  });
  const call = Object.freeze({ voter: "Bob", isSplitAbstain: true, vote });
  const { allAye, allNay, allAbstain } = classifyVoteCalls([call]);
  expect(allAye[0].vote.balance).toBe(vote.aye);
  expect(allNay[0].vote.balance).toBe(vote.nay);
  expect(allAbstain).toEqual([
    { ...call, vote: { balance: vote.abstain, vote: { conviction: 0 } } },
  ]);
});

it("ignores unknown call types", () => {
  expect(classifyVoteCalls([{}])).toEqual({
    allAye: [],
    allNay: [],
    allAbstain: [],
  });
});
