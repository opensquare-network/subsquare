import { expect, it } from "vitest";
import { TypeRegistry } from "@polkadot/types";
import { encodeAddress } from "@polkadot/util-crypto";
import { expectVote, getSubmittedVote } from "./voteRefresh";

const account = "alice";
const registry = new TypeRegistry();
const balance = "9007199254740993";

function submitted(codec) {
  return getSubmittedVote({ method: { args: [0, codec] } });
}

it("matches the submitted standard vote by account, direction, conviction and exact balance", () => {
  const vote = submitted(
    registry.createType("AccountVote", {
      Standard: { balance, vote: { aye: true, conviction: 2 } },
    }),
  );
  expect(vote).toEqual({ isStandard: true, balance, aye: true, conviction: 2 });

  const key = new Uint8Array(32).fill(1);
  const matches = expectVote({ account: encodeAddress(key, 0), vote });
  const current = { account: encodeAddress(key, 42), ...vote };

  for (const patch of [
    { account: "bob" },
    { isDelegating: true },
    { isStandard: false },
    { aye: false },
    { balance: "9007199254740992" },
    { conviction: 1 },
  ]) {
    expect(matches([{ ...current, ...patch }])).toBe(false);
  }
  expect(matches([current])).toBe(true);
});

it("checks both split amounts and the abstain amount before zero-value sides are filtered", () => {
  const split = submitted(
    registry.createType("AccountVote", { Split: { aye: balance, nay: 0 } }),
  );
  const splitAbstain = submitted({
    isSplitAbstain: true,
    asSplitAbstain: { aye: balance, nay: 0, abstain: 23 },
  });
  const current = {
    account,
    isSplit: true,
    ayeBalance: balance,
    nayBalance: "0",
  };
  const matches = expectVote({ account, vote: split });
  expect(matches([{ ...current, nayBalance: "1" }])).toBe(false);
  expect(matches([current])).toBe(true);

  const matchesAbstain = expectVote({ account, vote: splitAbstain });
  const row = { ...current, isSplit: false, isSplitAbstain: true };
  expect(matchesAbstain([current])).toBe(false);
  expect(matchesAbstain([{ ...row, abstainBalance: "22" }])).toBe(false);
  expect(matchesAbstain([{ ...row, abstainBalance: "23" }])).toBe(true);
});

it("does not treat an unknown vote or a missing signer as a removal", () => {
  const vote = submitted({});
  expect(vote).toBeUndefined();
  expect(expectVote({ account, vote }, [{ account }])([])).toBe(false);
  expect(expectVote({ vote: null }, [{ account }])([])).toBe(false);
});
