import { expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import queryDeposits from "./index";
import queryPapiDeposits from "./papi";

const bytes = new Uint8Array(32).fill(7);
const owner = encodeAddress(bytes, 0);
const alias = encodeAddress(bytes, 42);
const other = encodeAddress(new Uint8Array(32).fill(8), 0);
const amount = 9007199254740993n;
const tuple = [owner, amount];
const len = { toNumber: () => 12 };
const some = (value) => ({ isSome: true, unwrap: () => value });
const none = { isSome: false };

function requested(hash, value) {
  return [{ args: [hash] }, some({ isRequested: true, asRequested: value })];
}

function unrequested(hash, value) {
  return [
    { args: [hash] },
    some({ isUnrequested: true, asUnrequested: value }),
  ];
}

function papiRow(hash, type, value) {
  return { keyArgs: [{ asHex: () => hash }], value: { type, value } };
}

function item(hash, method, deposit, len = 12) {
  return { hash, method, deposit, depositor: owner, len };
}

it("keeps legacy order, reversed requested tickets and repeated unrequested rows", async () => {
  const unrelated = vi.fn();
  const ticket = [owner, { toJSON: () => "0x20000000000001" }];
  const a = unrequested("a", { ticket, len });
  const api = {
    query: {
      preimage: {
        statusFor: {
          entries: async () => [
            unrequested("old", { deposit: tuple, len }),
            requested("old2", { deposit: some(tuple), len: none }),
            requested("free", { deposit: none }),
          ],
        },
        requestStatusFor: {
          entries: async () => [
            a,
            requested("b", { maybeTicket: some(ticket), maybeLen: none }),
            requested("free", { maybeTicket: none }),
            [null, none],
            unrequested(
              { toString: unrelated },
              { ticket: [other, { toJSON: unrelated }], len },
            ),
            requested("c", { maybeTicket: some(ticket), maybeLen: some(len) }),
            a,
          ],
        },
      },
    },
  };

  expect(await queryDeposits(api, alias)).toEqual([
    item("old", "statusFor", amount.toString()),
    item("old2", "statusFor", amount.toString(), null),
    item("c", "requestStatusFor", "0x20000000000001"),
    item("b", "requestStatusFor", "0x20000000000001", null),
    item("a", "requestStatusFor", "0x20000000000001"),
    item("a", "requestStatusFor", "0x20000000000001"),
  ]);
  expect(unrelated).not.toHaveBeenCalled();
});

it("supports PAPI options and snake case without formatting unrelated deposits", async () => {
  const unrelated = vi.fn();
  const getEntries = vi
    .fn()
    .mockResolvedValue([
      papiRow("a", "Unrequested", { ticket: tuple, len: 12 }),
      papiRow("b", "Requested", { maybeTicket: tuple, maybeLen: undefined }),
      papiRow("free", "Requested", { maybeTicket: { type: "None" } }),
      papiRow("c", "Requested", {
        maybe_ticket: { type: "Some", value: tuple },
        maybe_len: 12,
      }),
      {
        keyArgs: [{ asHex: unrelated }],
        value: {
          type: "Unrequested",
          value: { ticket: [other, { toString: unrelated }] },
        },
      },
    ]);
  const papi = {
    query: {
      Preimage: {
        StatusFor: {
          getEntries: async () => [
            papiRow("old", "Requested", { deposit: tuple, len: 12 }),
          ],
        },
        RequestStatusFor: { getEntries },
      },
    },
  };

  expect(await queryPapiDeposits(papi, alias)).toEqual([
    item("old", "statusFor", amount.toString()),
    item("c", "requestStatusFor", amount.toString()),
    item("b", "requestStatusFor", amount.toString(), null),
    item("a", "requestStatusFor", amount.toString()),
  ]);
  expect(getEntries).toHaveBeenCalledWith({ at: "best" });
  expect(unrelated).not.toHaveBeenCalled();
});

it("skips missing addresses and propagates RPC failures", async () => {
  const entries = vi.fn().mockRejectedValue(new Error("offline"));
  const api = { query: { preimage: { statusFor: { entries } } } };
  const papi = {
    query: { Preimage: { RequestStatusFor: { getEntries: entries } } },
  };

  expect(await queryDeposits(api, null)).toEqual([]);
  expect(await queryPapiDeposits(papi, undefined)).toEqual([]);
  expect(entries).not.toHaveBeenCalled();
  await expect(queryDeposits(api, owner)).rejects.toThrow("offline");
  await expect(queryPapiDeposits(papi, owner)).rejects.toThrow("offline");
});
