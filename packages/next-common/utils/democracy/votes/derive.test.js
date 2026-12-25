import { expect, it } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { deriveVotes, normalizeVotes } from "./derive";

it("groups delegations across address prefixes without rounding or modifying the original votes", () => {
  const key = new Uint8Array(32).fill(1);
  const direct = {
    account: encodeAddress(key, 0),
    isStandard: true,
    aye: true,
    votes: "9007199254740993",
  };
  const delegated = {
    account: "Bob",
    target: encodeAddress(key, 42),
    isDelegating: true,
    aye: true,
    votes: "2",
    balance: "20",
  };
  const { flatVotes, nestedVotes } = deriveVotes([direct, delegated]);
  expect(flatVotes.allAye).toEqual([direct, delegated]);
  expect(nestedVotes.allAye).toEqual([
    {
      ...direct,
      directVoterDelegations: [delegated],
      totalVotes: "9007199254740995",
      totalDelegatedVotes: "2",
      totalDelegatedCapital: "20",
    },
  ]);
  expect(direct).not.toHaveProperty("totalVotes");
});

it("keeps both sides of a split vote separate in each view", () => {
  const votes = normalizeVotes([
    {
      account: "A",
      isSplit: true,
      ayeVotes: 2,
      nayVotes: 5,
      ayeBalance: 20,
      nayBalance: 50,
    },
  ]);
  expect(votes.map((v) => v.votes)).toEqual([5, 2]);
  const { flatVotes, nestedVotes } = deriveVotes(votes);
  expect(flatVotes.allAye).toMatchObject([{ balance: 20, votes: 2 }]);
  expect(nestedVotes.allNay).toMatchObject([
    { totalVotes: 5, directVoterDelegations: [] },
  ]);
});
