// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { subStorageRpc } from "./subStorageRpc";
import useSubFellowshipCoreMember from "next-common/hooks/fellowship/core/useSubFellowshipCoreMember";
import useSubCollectiveRank from "next-common/hooks/collectives/useSubCollectiveRank";

const api = {
  query: {
    fellowshipCore: { member: {} },
    fellowshipCollective: { members: {} },
  },
};
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "collectives" }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
}));
vi.mock("./subStorageRpc", () => ({ subStorageRpc: vi.fn() }));

let root, container, stop;
function Probe({ address }) {
  const { member, isLoading } = useSubFellowshipCoreMember(address);
  const { rank, loading } = useSubCollectiveRank(address);
  return (
    <span>
      {isLoading || loading
        ? "waiting"
        : `${member?.lastProof ?? "none"}/${rank ?? "none"}`}
    </span>
  );
}
async function render(address, count = 1) {
  await act(async () =>
    root.render(
      Array.from({ length: count }, (_, i) => (
        <Probe key={i} address={address} />
      )),
    ),
  );
}
function publish(index, value) {
  act(() => subStorageRpc.mock.calls[index][3](value));
}
function some(value) {
  return { isSome: true, unwrap: () => value };
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  stop = vi.fn();
  subStorageRpc.mockResolvedValue(stop);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shares subscriptions and clears removed storage values, including candidate rank zero", async () => {
  await render("Alice", 2);
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
  publish(0, some({ toJSON: () => ({ lastProof: 7 }) }));
  expect(container.textContent).toBe("waitingwaiting");
  publish(1, some({ rank: { toNumber: () => 0 } }));
  expect(container.textContent).toBe("7/07/0");
  await render("Alice");
  vi.runOnlyPendingTimers();
  expect(stop).not.toHaveBeenCalled();
  publish(0, { isSome: false });
  expect(container.textContent).toBe("none/0");
  publish(1, { isSome: false });
  expect(container.textContent).toBe("none/none");
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledTimes(2);
});
it("does not keep old data across addresses or subscribe to an absent address", async () => {
  await render("Alice");
  publish(0, some({ toJSON: () => ({ lastProof: 10 }) }));
  publish(1, some({ rank: { toNumber: () => 3 } }));
  expect(container.textContent).toBe("10/3");
  await render("Bob");
  vi.runOnlyPendingTimers();
  expect(container.textContent).toBe("waiting");
  publish(2, null);
  publish(3, null);
  expect(container.textContent).toBe("none/none");
  await render(undefined);
  vi.runOnlyPendingTimers();
  expect(subStorageRpc).toHaveBeenCalledTimes(4);
  expect(stop).toHaveBeenCalledTimes(4);
});
it("releases a late handle without overwriting a new subscription to the same address", async () => {
  const pending = Promise.withResolvers(),
    lateStop = vi.fn();
  subStorageRpc.mockReturnValueOnce(pending.promise);
  await render("Alice");
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  await render("Alice");
  publish(2, some({ toJSON: () => ({ lastProof: 8 }) }));
  publish(3, some({ rank: { toNumber: () => 2 } }));
  publish(0, some({ toJSON: () => ({ lastProof: 1 }) }));
  await act(async () => pending.resolve(lateStop));
  expect(container.textContent).toBe("8/2");
  expect(lateStop).toHaveBeenCalledOnce();
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledTimes(3);
  expect(lateStop).toHaveBeenCalledOnce();
});
