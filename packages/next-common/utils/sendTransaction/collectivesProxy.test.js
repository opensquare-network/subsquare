import { expect, it, vi } from "vitest";
import { wrapTransaction } from "./index";
import { proxyTypeLabel, normalizeProxyType } from "../proxyType";
import { backendApi } from "next-common/services/nextApi";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

const signer = { address: "Bob", proxyAddress: "Alice" };
const call = (section, method, ...args) => ({
  method: { section, method, args },
});
const vote = call("fellowshipCollective", "vote", 719, false);
const grant = (proxyType, delay = 0, delegate = "Bob") => ({
  delegate,
  delay,
  proxyType: { toJSON: () => proxyType },
});

function setup(...grants) {
  const proxies = vi.fn(async () => [grants]);
  const proxy = vi.fn();
  const referendumInfoFor = vi.fn(async () => ({
    unwrapOr: () => ({
      isOngoing: true,
      asOngoing: { track: { toNumber: () => 41 } },
    }),
  }));
  const api = {
    runtimeVersion: { specName: "collectives" },
    query: { proxy: { proxies }, fellowshipReferenda: { referendumInfoFor } },
    tx: { proxy: { proxy } },
  };
  return { api, proxies, proxy, referendumInfoFor };
}

it.each([
  ["Any", "Any"],
  [{ any: null }, "Any"],
  [{ nonTransfer: null }, "NonTransfer"],
  [{ Track: 41 }, "Track #41"],
  [JSON.stringify({ track: 42 }), "Track #42"],
])("displays proxy type %j without losing its argument", (value, label) => {
  expect(proxyTypeLabel(value)).toBe(label);
  expect(normalizeProxyType({ toJSON: () => value })).toEqual(
    normalizeProxyType(value),
  );
});

it.each([vote, call("fellowshipReferenda", "placeDecisionDeposit", 719)])(
  "pins the matching zero-delay grant for a poll instead of the first grant",
  async (tx) => {
    const { api, proxy, referendumInfoFor } = setup(
      grant({ track: 42 }),
      grant({ track: 41 }),
    );
    await wrapTransaction(api, tx, signer);
    expect(referendumInfoFor).toHaveBeenCalledWith(719);
    expect(proxy).toHaveBeenCalledWith("Alice", { Track: 41 }, tx);
  },
);

it("does not widen the selected authority to Any or a different Track", async () => {
  const { api, proxy, proxies } = setup(
    grant({ any: null }),
    grant({ track: 42 }),
    grant({ track: 41 }),
  );
  const selected = {
    address: "Bob",
    selectedProxyAddress: "Alice",
    selectedProxyType: JSON.stringify({ track: 42 }),
  };
  await expect(wrapTransaction(api, vote, selected)).rejects.toThrow(/proxy/i);

  proxies.mockResolvedValueOnce([[grant({ any: null })]]);
  await expect(
    wrapTransaction(api, vote, {
      ...selected,
      selectedProxyType: JSON.stringify({ track: 41 }),
    }),
  ).rejects.toThrow(/proxy/i);
  expect(proxy).not.toHaveBeenCalled();
});

it("checks the origin when submitting a new referendum", async () => {
  const { api, proxy } = setup(grant({ track: 41 }));
  backendApi.fetch.mockResolvedValue({
    result: [{ id: 41, origins: { FellowshipOrigins: "KillSwitchBots" } }],
  });
  const submit = (name) =>
    call("fellowshipReferenda", "submit", {
      toJSON: () => ({ fellowshipOrigins: name }),
    });
  const tx = submit("KillSwitchBots");
  await wrapTransaction(api, tx, signer);
  expect(proxy).toHaveBeenCalledWith("Alice", { Track: 41 }, tx);
  await expect(wrapTransaction(api, submit("Fellows"), signer)).rejects.toThrow(
    /proxy/i,
  );
});

it("rejects expired polls, delayed or unrelated grants and other actions", async () => {
  const { api, proxy, referendumInfoFor } = setup(
    grant({ track: 41 }),
    grant("Any", 3),
    grant("Any", 0, "Charlie"),
  );
  referendumInfoFor.mockResolvedValueOnce({ unwrapOr: () => null });
  await expect(wrapTransaction(api, vote, signer)).rejects.toThrow(/ongoing/);
  for (const tx of [
    call("utility", "batchAll", [vote]),
    call("ambassadorCollective", "vote", 719),
    call("fellowshipSalary", "payout"),
  ]) {
    await expect(wrapTransaction(api, tx, signer)).rejects.toThrow(/proxy/i);
  }
  expect(proxy).not.toHaveBeenCalled();
});

it("only permits Any to pay another account, preserving direct and self payouts", async () => {
  const { api, proxy, proxies } = setup(grant({ fellowship: null }));
  const tx = call("fellowshipSalary", "payoutOther", "Charlie");
  expect(await wrapTransaction(api, tx, { address: "Alice" })).toBe(tx);
  expect(proxies).not.toHaveBeenCalled();
  await expect(wrapTransaction(api, tx, signer)).rejects.toThrow(/Any/);
  await wrapTransaction(api, call("fellowshipSalary", "payout"), signer);
  expect(proxy).toHaveBeenCalledWith("Alice", "Fellowship", expect.anything());
  proxies.mockResolvedValueOnce([[grant("NonTransfer"), grant({ any: null })]]);
  await wrapTransaction(api, tx, signer);
  expect(proxy).toHaveBeenCalledWith("Alice", "Any", tx);
});

it("picks a compatible grant for self payouts and Ambassador votes", async () => {
  const { api, proxy } = setup(
    grant("Alliance"),
    grant("Fellowship"),
    grant("Ambassador"),
  );
  const payout = call("fellowshipSalary", "payout");
  const ballot = call("ambassadorCollective", "vote", 10, true);

  await wrapTransaction(api, payout, signer);
  expect(proxy).toHaveBeenCalledWith("Alice", "Fellowship", payout);
  await wrapTransaction(api, ballot, signer);
  expect(proxy).toHaveBeenCalledWith("Alice", "Ambassador", ballot);
});

it("does not add proxy queries on other chains", async () => {
  const { api, proxy, proxies } = setup();
  api.runtimeVersion.specName = "polkadot";
  await wrapTransaction(api, vote, signer);
  expect(proxies).not.toHaveBeenCalled();
  expect(proxy).toHaveBeenCalledWith("Alice", null, vote);
});
