import { expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import { blake2AsHex } from "@polkadot/util-crypto";
import {
  hub,
  relay,
  spend,
  spendLocal,
  forceBatch,
} from "next-common/hooks/preimages/fixtures/polkadot";
import { decodePreimageCall } from "next-common/utils/preimage/decodeCall.mjs";
import { decodeWithPapi } from "./decode";

function decode(item, fallback) {
  return decodeWithPapi(item, (bytes) =>
    decodePreimageCall(bytes, [() => hub, fallback]),
  );
}

it.each([spend, spendLocal, forceBatch])(
  "matches the on-chain hash of $method",
  ({ hash, hex }) => {
    expect(blake2AsHex(Binary.fromHex(hex))).toBe(hash);
  },
);

it.each([spend, spendLocal])(
  "decodes treasury.$method and its amount using relay metadata",
  async (sample) => {
    const fallback = vi.fn(async () => relay);
    const { proposal } = await decode(sample, fallback);
    expect(fallback).toHaveBeenCalledOnce();
    expect(proposal).toMatchObject({
      section: "treasury",
      method: sample.method,
    });
    expect(proposal.children.find((c) => c.name === "amount").value).toBe(
      sample.amount,
    );
  },
);

it("preserves all 200 hub batch arguments without loading relay metadata", async () => {
  const fallback = vi.fn();
  const { proposal } = await decode(forceBatch, fallback);
  expect(fallback).not.toHaveBeenCalled();
  expect(proposal).toMatchObject({ section: "utility", method: "forceBatch" });
  const calls = proposal.children[0].children;
  expect(calls).toHaveLength(200);
  expect(calls.map((call) => call.children[0].value)).toEqual(
    Array.from({ length: 200 }, (_, i) => 4871 + i),
  );
});

it("distinguishes absent bytes from an invalid call", async () => {
  const decoder = vi.fn();
  expect(await decodeWithPapi({ hash: "empty" }, decoder)).toMatchObject({
    proposal: null,
    proposalError: null,
    proposalLength: 0,
    proposalWarning: "No preimage bytes found",
  });
  expect(decoder).not.toHaveBeenCalled();
  const invalid = await decode({ hex: "0xffff" }, () => relay);
  expect(invalid.proposalError).toMatch(/Unable to decode/);
});

it("hides the list proposal when the stored length differs", async () => {
  const row = await decode(
    { ...spendLocal, unrequested: { len: 44 } },
    () => relay,
  );
  expect(row.proposalWarning).toContain("43 bytes vs 44 bytes");
  expect(row.proposal).toBeNull();
});
