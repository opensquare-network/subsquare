// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import Popup from "./popupContent";
import { createSendTxEventHandler } from "next-common/utils/sendTransaction/sendSubstrateTx";

const toast = vi.fn(),
  refresh = vi.fn(),
  finalized = vi.fn();
let api, root, el, props, estimate, ranks, statuses, relay, chain;
vi.mock("react-redux", () => ({ useDispatch: () => toast }));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/utils/chain", () => ({
  isCollectivesChain: (name) => name === "collectives",
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCoreFellowshipPallet: () => "core",
  useRankedCollectivePallet: () => "ranked",
}));
vi.mock("./columns", () => ({
  rankColumn: { name: "Rank", render: (m) => m.rank },
  memberColumn: { name: "Address", render: (m) => m.address },
}));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/utils/hooks/useScreenSize", () => ({
  useScreenSize: () => 1000,
}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("@osn/icons/subsquare", () => ({ SystemLoading: () => null }));
vi.mock("next-common/components/noData", () => ({ default: () => null }));
vi.mock("next-common/components/checkbox", () => ({
  default: ({ checked, onClick }) => (
    <button role="checkbox" aria-checked={checked} onClick={onClick} />
  ),
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (p) => {
    props = p;
    return null;
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: ({ children }) => children }),
);
vi.mock("next-common/components/estimatedGas", () => ({
  default: ({ getTxFunc }) => {
    estimate = getTxFunc;
    return null;
  },
}));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: (m) => m,
}));

const num = (n) => ({ toNumber: () => n });
const some = (value) => ({ isSome: true, unwrap: () => value });
const member = (address, rank = 1, lastProof = 90) => ({
  address,
  rank,
  status: { lastProof },
});
const show = (rows, loading = false) =>
  act(async () =>
    root.render(
      <Popup
        expiredMembers={rows.map((m) =>
          typeof m === "string" ? member(m) : m,
        )}
        isLoading={loading}
        onInBlock={refresh}
        onFinalized={finalized}
      />,
    ),
  );
const toggle = (index) =>
  act(async () => el.querySelectorAll("button")[index].click());
const checked = () =>
  [...el.querySelectorAll("button")].map(
    (b) => b.getAttribute("aria-checked") === "true",
  );
async function confirm() {
  let result;
  await act(async () => {
    result = await props.getTxFunc();
  });
  return result;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  el = document.createElement("div");
  root = createRoot(el);
  chain = "collectives";
  relay = vi.fn(async () => some({ relayParentNumber: num(100) }));
  statuses = vi.fn(async (addresses) =>
    addresses.map(() => some({ lastProof: num(90) })),
  );
  ranks = vi.fn(async (addresses) =>
    addresses.map(() => some({ rank: num(1) })),
  );
  api = {
    rpc: {
      chain: { getHeader: async () => ({ hash: "head", number: num(50) }) },
    },
    at: vi.fn(async () => ({
      query: {
        core: {
          member: { multi: statuses },
          params: async () => ({
            toJSON: () => ({ demotionPeriod: [10, 20], offboardTimeout: 10 }),
          }),
        },
        ranked: { members: { multi: ranks } },
        parachainSystem: { validationData: relay },
      },
    })),
    tx: { core: { bump: (a) => a }, utility: { batch: (calls) => calls } },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("keeps only the selected address across reordering, additions and loading", async () => {
  await show([], true);
  expect(props.disabled).toBe(true);
  await show(["A", "B"]);
  await toggle(2);
  expect(estimate()).toBe("A");
  const key = props.submissionKey;
  await show(["B", "A", "C"]);
  expect(checked()).toEqual([false, false, true, false]);
  expect(props.submissionKey).toEqual(key);
  await show([], true);
  expect(props.disabled).toBe(true);
  await show(["C", "A", "B"]);
  expect(estimate()).toBe("A");
  expect(statuses).not.toHaveBeenCalled();
  expect(await confirm()).toBe("A");
  expect(api.at).toHaveBeenCalledWith("head");
  expect(statuses).toHaveBeenCalledWith(["A"]);
  expect(ranks).toHaveBeenCalledWith(["A"]);
});
it("keeps an empty selection and only selects new rows on explicit select all", async () => {
  await show(["A", "B"]);
  await toggle(0);
  await show(["C", "A"]);
  expect(props.disabled).toBe(true);
  expect(estimate()).toBeUndefined();
  expect(await confirm()).toBeUndefined();
  expect(api.at).not.toHaveBeenCalled();
  await toggle(0);
  expect(estimate()).toEqual(["C", "A"]);
  await show([]);
  await show(["A"]);
  expect(props.disabled).toBe(true);
});
it("drops a removed member permanently and never reorders an existing batch", async () => {
  await show(["A", "B", "C"]);
  await show(["C", "B", "A"]);
  expect(estimate()).toEqual(["A", "B", "C"]);
  await show(["C", "B"]);
  await show(["A", "B", "C"]);
  expect(estimate()).toEqual(["B", "C"]);
});
it("requires confirmation again if the chain no longer includes an eligible member", async () => {
  await show(["A", "B"]);
  ranks.mockResolvedValueOnce([{ isNone: true }, some({ rank: num(1) })]);
  expect(await confirm()).toBeUndefined();
  expect(el.querySelector("[role=alert]")).toBeTruthy();
  expect(estimate()).toBe("B");
  expect(await confirm()).toBe("B");
  expect(ranks).toHaveBeenLastCalledWith(["B"]);
});
it("drops changed ranks, renewed proofs and removed candidates without signing", async () => {
  await show(["A", "B", "C"]);
  statuses.mockResolvedValueOnce([
    some({ lastProof: num(90) }),
    some({ lastProof: num(99) }),
    { isNone: true },
  ]);
  ranks.mockResolvedValueOnce([
    some({ rank: num(0) }),
    some({ rank: num(1) }),
    some({ rank: num(1) }),
  ]);
  expect(await confirm()).toBeUndefined();
  expect(props.disabled).toBe(true);
  expect(estimate()).toBeUndefined();
});
it("stops on incomplete reads or RPC failure and allows a manual retry", async () => {
  await show(["A"]);
  ranks.mockResolvedValueOnce([]).mockRejectedValueOnce(Error("offline"));
  await expect(confirm()).rejects.toThrow();
  await expect(confirm()).rejects.toThrow();
  expect(await confirm()).toBe("A");
});
it("uses local height outside Collectives and the offboarding period for candidates", async () => {
  chain = "local";
  await show([member("C", 0, 40)]);
  statuses.mockResolvedValueOnce([some({ lastProof: num(40) })]);
  ranks.mockResolvedValueOnce([some({ rank: num(0) })]);
  expect(await confirm()).toBe("C");
  expect(relay).not.toHaveBeenCalled();
  await act(async () => props.onFinalized());
  expect(toast).toHaveBeenCalledWith("1 candidate offboarded successfully");
});
it.each([true, false])(
  "refreshes members and reports only full success (interrupted=%s)",
  async (interrupted) => {
    await show(["A", "B"]);
    expect(await confirm()).toEqual(["A", "B"]);
    const notify = createSendTxEventHandler({
      ...props,
      onError: props.onTxError,
    });
    const events = [
      { event: { section: "system", method: "ExtrinsicSuccess", data: [] } },
    ];
    if (interrupted)
      events.unshift({
        event: {
          section: "utility",
          method: "BatchInterrupted",
          data: [1, { type: "Error" }],
        },
      });
    await act(async () =>
      notify({ status: { isInBlock: true, asInBlock: "hash" }, events }),
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(toast).not.toHaveBeenCalled();
    await act(async () => notify({ status: { isFinalized: true }, events }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(finalized).toHaveBeenCalledTimes(interrupted ? 0 : 1);
    if (interrupted) {
      expect(toast).not.toHaveBeenCalled();
      await show(["A", "C", "B"]);
      expect(await confirm()).toBe("B");
    } else expect(toast).toHaveBeenCalledWith("2 members demoted successfully");
  },
);

it("does not restore an address deselected while a verification was pending", async () => {
  await show(["A", "B"]);
  const key = props.submissionKey;
  const pending = Promise.withResolvers();
  ranks.mockReturnValueOnce(pending.promise);
  const check = props.getTxFunc();
  await toggle(2);
  expect(props.submissionKey).not.toEqual(key);
  await act(async () => {
    pending.resolve([{ isNone: true }, some({ rank: num(1) })]);
    expect(await check).toBeUndefined();
  });
  expect(estimate()).toBe("A");
  expect(await confirm()).toBe("A");
});
it("clears a selection when a refresh changes the displayed rank or proof", async () => {
  await show(["A", "B", "C"]);
  await show([member("A", 2), member("B", 1, 80), "C"]);
  expect(checked()).toEqual([false, false, false, true]);
  expect(estimate()).toBe("C");
  expect(await confirm()).toBe("C");
});
it("uses the relay deadline even if the local chain has passed it", async () => {
  api.rpc.chain.getHeader = async () => ({ hash: "head", number: num(500) });
  relay.mockResolvedValueOnce(some({ relayParentNumber: num(99) }));
  await show(["A"]);
  expect(await confirm()).toBeUndefined();
  expect(props.disabled).toBe(true);
});
it("does not fall back to local height after a failed relay read", async () => {
  relay.mockResolvedValueOnce({ isNone: true });
  await show(["A"]);
  await expect(confirm()).rejects.toThrow("Could not verify");
  expect(estimate()).toBe("A");
  expect(await confirm()).toBe("A");
});
it("blocks a malformed status even when a different member is eligible", async () => {
  statuses.mockResolvedValueOnce([some({ lastProof: num(90) }), some({})]);
  await show(["A", "B"]);
  await expect(confirm()).rejects.toThrow("Could not verify");
  expect(estimate()).toEqual(["A", "B"]);
});

it("ignores an old node response even when the selection is unchanged", async () => {
  await show(["A", "B"]);
  const pending = Promise.withResolvers();
  ranks.mockReturnValueOnce(pending.promise);
  const check = props.getTxFunc();
  api = { ...api };
  await show(["A", "B"]);
  await act(async () => {
    pending.resolve([some({ rank: num(1) }), { isNone: true }]);
    expect(await check).toBeUndefined();
  });
  expect(estimate()).toEqual(["A", "B"]);
});
it("does not auto-select newcomers when the first ready list was empty", async () => {
  await show([]);
  await show(["A"]);
  expect(props.disabled).toBe(true);
  await toggle(1);
  expect(await confirm()).toBe("A");
});
