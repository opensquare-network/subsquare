import VotingBalanceSigner from "next-common/components/popup/fields/votingBalanceSigner";
import useDeposit from "next-common/components/publicProposal/second/popup/useDeposit";
// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAddressVotingBalance } from "./useAddressVotingBalance";

let root, api, result, account;
const free = (value) => ({ toJSON: () => ({ data: { free: value } }) });
function Probe({ address }) {
  result = useAddressVotingBalance(api, address);
  return null;
}
function show(address) {
  return act(async () => root.render(<Probe address={address} />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  account = vi.fn().mockResolvedValue(free(8));
  api = { query: { system: { account } } };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
it("keeps the proxy balance when an earlier signer finishes last", async () => {
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise);
  await show("signer");
  await show("proxy");
  expect(result.balance).toBe(8);
  await act(async () => old.resolve(free(100)));
  expect(result.balance).toBe(8);
  await show(null);
  expect(result.balance).toBeNull();
});
it("invalidates the old node immediately, even when the address is unchanged", async () => {
  await show("multisig");
  const next = Promise.withResolvers();
  api = { ...api };
  account.mockReturnValueOnce(next.promise);
  await show("multisig");
  expect(result.balance).toBeNull();
  expect(result.isLoading).toBe(true);
  await act(async () => next.resolve(free(0)));
  expect(result.balance).toBe(0);
  expect(result.isLoading).toBe(false);
});
it("refreshes the same account without exposing an earlier response", async () => {
  await show("A");
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise).mockResolvedValueOnce(free("25"));
  await act(async () => result.refresh());
  expect(result.balance).toBeNull();
  await act(async () => result.refresh());
  await act(async () => old.resolve(free(60)));
  expect(result.balance).toBe("25");
});
it("retries a rejected or incomplete account and preserves a confirmed zero", async () => {
  account
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(free(undefined))
    .mockResolvedValueOnce(free("0"));
  await show("A");
  expect(result.failed).toBe(true);
  expect(result.isLoading).toBe(false);
  await act(async () => result.refresh());
  expect(result.failed).toBe(true);
  expect(result.balance).toBeNull();
  await act(async () => result.refresh());
  expect(result.failed).toBe(false);
  expect(result.balance).toBe("0");
});

vi.mock("next-common/components/popup/fields/signerField", () => ({
  default: ({ balance, isBalanceLoading }) =>
    isBalanceLoading ? "waiting" : balance ?? "",
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
it("withholds a deposit check on failure and retries from the signer field", async () => {
  const host = document.createElement("div");
  act(() => root.unmount());
  root = createRoot(host);
  account
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(free(0));
  function Field() {
    const query = useAddressVotingBalance(api, "A");
    const { isLoading, balanceInsufficient } = useDeposit(
      "4",
      query.balance,
      query.balance != null,
    );
    return (
      <>
        <VotingBalanceSigner query={query} />
        {isLoading ? "unchecked" : balanceInsufficient ? "insufficient" : "ok"}
      </>
    );
  }
  await act(async () => root.render(<Field />));
  expect(host.textContent).toContain("Retry");
  expect(host.textContent).toContain("unchecked");
  expect(host.textContent).not.toContain("0");
  await act(async () => host.querySelector("button").click());
  expect(host.textContent).toBe("0insufficient");
});
