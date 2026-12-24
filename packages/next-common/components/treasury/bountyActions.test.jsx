// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BountySidebar from "../pages/components/bounty/sidebar";
import ChildBountySidebar from "../pages/components/childBounty/sidebar";
import NewChildBountyButton from "./bounty/newChildBountyButton";
import NewChild from "./multiAssetBounty/newChildBountyButton";
import Award from "./multiAssetBounty/award";
import Close from "./multiAssetBounty/closeBounty";
import useSubAddressBalanceWithPapi from "next-common/utils/hooks/useSubAddressBalanceWithPapi";

let root, host, api, data, blockHash;
const checkPallet = () => true;
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api, checkPallet, blockHash }),
  useContextPapiApi: () => api,
}));
vi.mock("next-common/context/post", () => ({ useOnchainData: () => data }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "me",
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/utils/isSameAddress", () => ({
  isSameAddress: (a, b) => a === b,
}));
vi.mock("next-common/hooks/accountAuthority/useAccountRole", () => ({
  default: () => ({ roles: [{}] }),
}));
vi.mock("next-common/hooks/treasury/bounty/useIsChildBountyFinished", () => ({
  default: () => false,
}));
vi.mock("next-common/components/layout/sidebar/rightBarWrapper", () => ({
  RightBarWrapper: "aside",
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/components/splitRoleMenuButton", () => ({
  default: ({ action, disabled }) => (
    <button disabled={disabled}>{action}</button>
  ),
}));
vi.mock("./common/bountySidebarActionTip", () => ({ default: () => null }));
vi.mock("./bounty/balance", () => ({ default: () => null }));
vi.mock("./bounty/curator", () => ({ default: () => null }));
vi.mock("./bounty/proposeCurator/button", () => ({ default: () => null }));
vi.mock("./bounty/claim", () => ({ default: () => null }));
vi.mock("./bounty/newChildBountyPopup", () => ({ default: () => null }));
vi.mock("./bounty/acceptCurator/useAcceptCuratorPopup", () => ({
  useAcceptCuratorPopup: () => ({}),
}));
vi.mock("./childBounty/balance", () => ({ default: () => null }));
vi.mock("./childBounty/metadata", () => ({ default: () => null }));
vi.mock("./childBounty/claim", () => ({
  default: () => null,
  ChildBountyClaimed: () => null,
}));
vi.mock("./childBounty/proposeCurator/useProposeCurator", () => ({
  default: () => ({}),
}));
vi.mock("./multiAssetBounty/newChildBountyPopup", () => ({
  default: () => null,
}));
vi.mock("./multiAssetBounty/award/useAwardPopup", () => ({
  default: () => ({}),
}));
vi.mock("./multiAssetBounty/closeBounty/useCloseBountyPopup", () => ({
  default: () => ({}),
}));
vi.mock("./multiAssetBounty/closeBounty/usePendingCloseBountyMultisig", () => ({
  default: () => ({}),
}));

function storage() {
  const listeners = new Map();
  const unsubscribe = vi.fn((listener) => listeners.delete(listener));
  return {
    getValue: vi.fn().mockResolvedValue(undefined),
    watchValue: vi.fn((...args) => ({
      subscribe(listener) {
        listeners.set(listener, args.at(-1)?.at);
        return { unsubscribe: () => unsubscribe(listener) };
      },
    })),
    unsubscribe,
    emit(best, finalized = best) {
      act(() =>
        listeners.forEach((at, listener) =>
          (listener.next ?? listener)({
            value: at === "best" ? best : finalized,
          }),
        ),
      );
    },
    fail() {
      act(() =>
        listeners.forEach((_, listener) =>
          listener.error?.(new Error("offline")),
        ),
      );
    },
  };
}

function node() {
  return {
    query: {
      Bounties: { Bounties: storage() },
      ChildBounties: {
        ChildBounties: storage(),
        ParentChildBounties: storage(),
      },
      MultiAssetBounties: {
        Bounties: storage(),
        ChildBountiesPerParent: storage(),
      },
      System: { Account: storage() },
    },
    constants: {
      ChildBounties: { MaxActiveChildBountyCount: async () => 1 },
      MultiAssetBounties: { MaxActiveChildBountyCount: async () => 1 },
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  api = node();
  blockHash = null;
  data = { address: "pot", bountyIndex: 0, parentBountyId: 0, index: 0 };
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const render = (element) => act(async () => root.render(element));
const active = { status: { type: "Active", value: { curator: "me" } } };
const proposed = {
  status: { type: "CuratorProposed", value: { curator: "me" } },
};
const disabled = () =>
  Array.from(host.querySelectorAll("button"), (button) => button.disabled);

it("shares bounty zero's best status and waits for a known parent child count", async () => {
  const parent = api.query.Bounties.Bounties;
  const count = api.query.ChildBounties.ParentChildBounties;
  await render(<BountySidebar />);
  expect(parent.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  parent.emit(proposed);
  expect(host.textContent).toBe("Accept Curator");
  expect(parent.getValue).not.toHaveBeenCalled();
  parent.emit(active);
  await render(<BountySidebar />);
  expect(parent.watchValue).toHaveBeenCalledOnce();
  expect(count.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  expect(host.textContent).toBe("New Child Bounty");
  expect(disabled()).toEqual([true]);
  count.emit(0);
  expect(disabled()).toEqual([false]);
  count.emit(1);
  expect(disabled()).toEqual([true]);
  count.emit(undefined);
  expect(disabled()).toEqual([true]);
  parent.emit(undefined);
  expect(host.textContent).toBe("");
  parent.emit(proposed);
  expect(host.textContent).toBe("Accept Curator");
});

it("uses the sidebar's live curator proposal without a finalized lookup", async () => {
  data.bountyIndex = 4;
  const parent = api.query.Bounties.Bounties;
  await render(<BountySidebar />);
  await act(async () => parent.emit(proposed));
  expect(parent.getValue).not.toHaveBeenCalled();
  expect(disabled()).toEqual([false]);
  parent.emit({
    status: { type: "CuratorProposed", value: { curator: "other" } },
  });
  expect(disabled()).toEqual([true]);
});

it("shows the best action ahead of finality and clears it in a historical view", async () => {
  data.bountyIndex = 4;
  const parent = api.query.Bounties.Bounties;
  await render(<BountySidebar />);
  await act(async () => parent.emit(active, proposed));
  expect(host.textContent).toBe("New Child Bounty");
  blockHash = "0x1234";
  await render(<BountySidebar />);
  expect(host.textContent).toBe("");
  vi.runOnlyPendingTimers();
  expect(parent.unsubscribe).toHaveBeenCalledOnce();
  blockHash = null;
  await render(<BountySidebar />);
  expect(host.textContent).toBe("");
  parent.emit(proposed);
  expect(host.textContent).toBe("Accept Curator");
});

it("waits for the current node's child limit and ignores a late response from the old node", async () => {
  data.bountyIndex = 4;
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  api.constants.ChildBounties.MaxActiveChildBountyCount = () => old.promise;
  await render(<NewChildBountyButton />);
  api = node();
  api.constants.ChildBounties.MaxActiveChildBountyCount = () => current.promise;
  await render(<NewChildBountyButton />);
  api.query.Bounties.Bounties.emit(active);
  api.query.ChildBounties.ParentChildBounties.emit(0);
  await act(async () => old.resolve(1));
  expect(disabled()).toEqual([true]);
  await act(async () => current.resolve(1));
  expect(disabled()).toEqual([false]);
});

it("tracks child 0_0 and its parent at best through curator changes and rollback", async () => {
  const child = api.query.ChildBounties.ChildBounties;
  const parent = api.query.Bounties.Bounties;
  await render(<ChildBountySidebar />);
  expect(child.watchValue).toHaveBeenCalledWith(0, 0, { at: "best" });
  child.emit({ status: { type: "Added" } });
  expect(parent.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  expect(disabled()).toEqual([true]);
  parent.emit(active);
  expect(disabled()).toEqual([false]);
  parent.emit(undefined);
  expect(disabled()).toEqual([true]);
  child.emit(proposed);
  expect(host.textContent).toBe("Accept Curator");
  expect(child.getValue).not.toHaveBeenCalled();
  child.emit(undefined);
  expect(host.textContent).toBe("");
  child.emit(proposed);
  data.index = 1;
  await render(<ChildBountySidebar />);
  expect(host.textContent).toBe("");
  expect(child.watchValue).toHaveBeenLastCalledWith(0, 1, { at: "best" });
});

it("keeps unknown multi-asset counts distinct from zero for create, award and close", async () => {
  const { Bounties, ChildBountiesPerParent: count } =
    api.query.MultiAssetBounties;
  await render(
    <>
      <NewChild />
      <Award />
      <Close />
    </>,
  );
  Bounties.emit(active);
  expect(disabled()).toEqual([true, true, true]);
  count.emit(undefined);
  expect(disabled()).toEqual([true, true, true]);
  count.emit(0);
  expect(disabled()).toEqual([false, false, false]);
  count.emit(1, 0);
  expect(disabled()).toEqual([true, true, true]);
  count.emit(0);
  expect(disabled()).toEqual([false, false, false]);
  count.fail();
  expect(disabled()).toEqual([true, true, true]);
});

it("shares one best count until the last action leaves and isolates the next parent", async () => {
  const { Bounties, ChildBountiesPerParent: count } =
    api.query.MultiAssetBounties;
  await render(
    <>
      <NewChild />
      <Award />
      <Close />
    </>,
  );
  expect(count.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  expect(count.watchValue).toHaveBeenCalledOnce();
  expect(Bounties.watchValue).toHaveBeenCalledOnce();
  Bounties.emit(active);
  count.emit(0);
  await render(
    <>
      <NewChild />
    </>,
  );
  vi.runOnlyPendingTimers();
  expect(count.unsubscribe).not.toHaveBeenCalled();
  data.bountyIndex = 7;
  await render(<NewChild />);
  vi.runOnlyPendingTimers();
  expect(count.unsubscribe).toHaveBeenCalledOnce();
  expect(count.watchValue).toHaveBeenLastCalledWith(7, { at: "best" });
  Bounties.emit(active);
  expect(disabled()).toEqual([true]);
});

function Balance() {
  const { balance, isLoading } = useSubAddressBalanceWithPapi(data.address);
  return <span>{isLoading ? "waiting" : balance}</span>;
}

it("follows free plus reserved at best and drops stale balances on removal, address and API changes", async () => {
  const account = api.query.System.Account;
  await render(<Balance />);
  expect(account.watchValue).toHaveBeenCalledWith("pot", { at: "best" });
  account.emit({ data: { free: 9007199254740993n, reserved: 2n } });
  expect(host.textContent).toBe("9007199254740995");
  account.emit(undefined);
  expect(host.textContent).toBe("waiting");
  account.emit({ data: { free: 0n, reserved: 0n } });
  expect(host.textContent).toBe("0");
  data.address = "next";
  await render(<Balance />);
  expect(host.textContent).toBe("waiting");
  vi.runOnlyPendingTimers();
  expect(account.unsubscribe).toHaveBeenCalledOnce();
  account.emit({ data: { free: 1n, reserved: 3n } });
  expect(host.textContent).toBe("4");
  api = node();
  await render(<Balance />);
  account.emit({ data: { free: 6n, reserved: 2n } });
  expect(host.textContent).toBe("waiting");
  vi.runOnlyPendingTimers();
  expect(account.unsubscribe).toHaveBeenCalledTimes(2);
});
