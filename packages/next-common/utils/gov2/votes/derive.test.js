import { encodeAddress } from "@polkadot/util-crypto";
import { expect, it } from "vitest";
import {
  flattenGroups,
  getNestedVotes,
  getVotesData,
  groupVotes,
  normalizedNestedVote,
} from "./derive";

const key = new Uint8Array(32).fill(1);
const aye = {
  account: encodeAddress(key, 0),
  isStandard: true,
  aye: true,
  balance: "9007199254740993",
  votes: "9007199254740994",
};
const delegation = {
  target: encodeAddress(key, 42),
  isDelegating: true,
  aye: true,
  balance: "10",
  votes: "20",
};
const nay = {
  account: aye.account,
  isSplit: true,
  aye: false,
  balance: "30",
  votes: "3",
};
const abstain = {
  account: aye.account,
  isSplitAbstain: true,
  isAbstain: true,
  balance: "40",
  votes: "4",
};
const votes = [abstain, delegation, nay, aye, delegation];
const emptyData = {
  delegationVotes: [],
  directVotes: [],
  delegationCapitalValue: "0",
  delegationVotesValue: "0",
  directCapitalValue: "0",
  directVotesValue: "0",
  totalCapitalValue: "0",
  totalVotesValue: "0",
};

it.each([{ input: null }, { input: [] }])(
  "returns empty groups and string totals for $input",
  ({ input }) => {
    const empty = { allAye: [], allNay: [], allAbstain: [] };
    expect(groupVotes(input)).toStrictEqual(empty);
    expect(getNestedVotes(input)).toStrictEqual(empty);
    expect(flattenGroups(getNestedVotes(input))).toStrictEqual([]);
    expect(getVotesData(input)).toStrictEqual(emptyData);
  },
);

it("preserves order, duplicates and independent direction flags", () => {
  const both = { ...abstain, aye: false };
  const groups = groupVotes([...votes, { aye: null }, both]);
  expect(groups).toStrictEqual({
    allAye: [delegation, aye, delegation],
    allNay: [nay, both],
    allAbstain: [abstain, both],
  });
});

it("nests matching SS58 delegations only under standard votes", () => {
  const other = { ...delegation, target: "other" };
  const nested = getNestedVotes([...votes, other, aye]);
  const nestedAye = {
    ...aye,
    directVoterDelegations: [delegation, delegation],
    totalVotes: "9007199254741034",
    totalDelegatedVotes: "40",
    totalDelegatedCapital: "20",
  };
  const noDelegations = {
    directVoterDelegations: [],
    totalDelegatedVotes: 0,
    totalDelegatedCapital: 0,
  };
  const nestedNay = { ...nay, ...noDelegations, totalVotes: "3" };
  const nestedAbstain = { ...abstain, ...noDelegations, totalVotes: "4" };
  expect(nested).toStrictEqual({
    allAye: [nestedAye, nestedAye],
    allNay: [nestedNay],
    allAbstain: [nestedAbstain],
  });
  expect(flattenGroups(nested)).toStrictEqual([
    nestedAye,
    nestedAye,
    nestedNay,
    nestedAbstain,
  ]);
});

it("matches the single-voter lookup for mixed targets without merging missing addresses", () => {
  const evm = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
  const direct = [aye.account, evm, "alice", null, undefined, ""].map(
    (account) => ({ ...aye, account }),
  );
  const targets = [
    undefined,
    evm.toLowerCase(),
    "ALICE",
    delegation.target,
    null,
    "alice",
    "",
    aye.account,
    evm,
    delegation.target,
  ];
  const delegated = targets.map((target, i) => ({
    ...delegation,
    target,
    balance: String(i),
  }));

  expect(getNestedVotes([...direct, ...delegated]).allAye).toStrictEqual(
    direct.map((vote) => normalizedNestedVote(vote, delegated)),
  );
});

it("matches EVM targets across case and keeps matching zero sums as strings", () => {
  const account = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
  const vote = { ...aye, account, votes: 0 };
  const zero = {
    ...delegation,
    target: account.toLowerCase(),
    balance: 0,
    votes: 0,
  };
  expect(normalizedNestedVote(vote, [delegation, zero])).toStrictEqual({
    ...vote,
    directVoterDelegations: [zero],
    totalVotes: "0",
    totalDelegatedVotes: "0",
    totalDelegatedCapital: "0",
  });
  expect(normalizedNestedVote(vote, [delegation])).toStrictEqual({
    ...vote,
    directVoterDelegations: [],
    totalVotes: "0",
    totalDelegatedVotes: 0,
    totalDelegatedCapital: 0,
  });
  expect(normalizedNestedVote({ ...nay, votes: 0 }, []).totalVotes).toBe(0);
});

it("sums direct and delegated capital and votes separately for each group", () => {
  const { allAye, allNay, allAbstain } = groupVotes(votes);
  expect(getVotesData(allAye)).toStrictEqual({
    delegationVotes: [delegation, delegation],
    directVotes: [aye],
    delegationCapitalValue: "20",
    delegationVotesValue: "40",
    directCapitalValue: "9007199254740993",
    directVotesValue: "9007199254740994",
    totalCapitalValue: "9007199254741013",
    totalVotesValue: "9007199254741034",
  });
  expect(getVotesData(allNay)).toStrictEqual({
    ...emptyData,
    directVotes: [nay],
    directCapitalValue: "30",
    directVotesValue: "3",
    totalCapitalValue: "30",
    totalVotesValue: "3",
  });
  expect(getVotesData(allAbstain)).toStrictEqual({
    ...emptyData,
    directVotes: [abstain],
    directCapitalValue: "40",
    directVotesValue: "4",
    totalCapitalValue: "40",
    totalVotesValue: "4",
  });
});
