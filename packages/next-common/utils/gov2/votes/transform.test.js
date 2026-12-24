import { expect, it, vi } from "vitest";
import { transformVotesData } from "next-common/hooks/useReferendaVotesBackend";
import {
  extractSplitAbstainVotes,
  extractSplitVotes,
} from "../useVotesFromServer";

vi.mock("next-common/services/nextApi", () => ({}));
vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/constants", () => ({}));
vi.mock("next-common/hooks/useReferendaVotesGraphQL", () => ({}));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({}),
);

const split = {
  referendumIndex: 42,
  account: "alice",
  isSplit: true,
  ayeBalance: "10",
  ayeVotes: "1",
  nayBalance: "90",
  nayVotes: "9",
};
const common = {
  referendumIndex: 42,
  account: "alice",
  isDelegating: false,
  conviction: 0,
};
const aye = { ...common, aye: true, balance: "10", votes: "1" };
const nay = { ...common, aye: false, balance: "90", votes: "9" };

it("emits split sides in aye/nay order only for positive balances", () => {
  const yes = { ...aye, isSplit: true };
  const no = { ...nay, isSplit: true };
  expect(extractSplitVotes(split)).toStrictEqual([yes, no]);
  expect(extractSplitVotes({ ...split, ayeBalance: "0" })).toStrictEqual([no]);
  expect(extractSplitVotes({ ...split, nayBalance: "0" })).toStrictEqual([yes]);
});

it("extracts abstain first even at zero, then filters zero votes without sorting", () => {
  const vote = {
    ...split,
    isSplit: false,
    isSplitAbstain: true,
    abstainBalance: "0",
    abstainVotes: "0",
  };
  const sides = [
    { ...aye, isSplitAbstain: true },
    { ...nay, isSplitAbstain: true },
  ];
  expect(extractSplitAbstainVotes(vote)).toStrictEqual([
    {
      ...common,
      isSplitAbstain: true,
      isAbstain: true,
      balance: "0",
      votes: "0",
    },
    ...sides,
  ]);
  expect(transformVotesData([vote])).toStrictEqual(sides);
});
