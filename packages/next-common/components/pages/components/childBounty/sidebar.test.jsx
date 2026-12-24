// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextPapi } from "next-common/context/papi";
import { useOnchainData } from "next-common/context/post";
import Sidebar from "./sidebar";

vi.mock("next-common/context/papi", () => ({
  useContextPapi: vi.fn(),
  useContextPapiApi: () => useContextPapi().api,
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: vi.fn(),
  usePostState: () => useOnchainData().state.state,
  usePostResource: () => ({
    capabilities: { childBounty: { finalStates: ["Claimed"] } },
  }),
}));
vi.mock("next-common/components/layout/sidebar/rightBarWrapper", () => ({
  RightBarWrapper: "aside",
}));
vi.mock("next-common/components/treasury/childBounty/balance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/treasury/childBounty/metadata", () => ({
  default: () => null,
}));
vi.mock("next-common/components/treasury/childBounty/claim", () => ({
  default: ({ status }) => (status?.type === "PendingPayout" ? "Claim" : null),
  ChildBountyClaimed: () => "Claimed",
}));
vi.mock("next-common/components/treasury/bounty/acceptCurator/button", () => ({
  default: () => "Accept",
}));
vi.mock(
  "next-common/components/treasury/common/bountySidebarActionTip",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/treasury/childBounty/proposeCurator/useProposeCurator",
  () => ({ default: () => ({}) }),
);
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "Alice",
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));

function storage() {
  const unsubscribe = vi.fn();
  let next;
  const watchValue = vi.fn(() => ({
    subscribe(observer) {
      next = typeof observer === "function" ? observer : observer.next;
      return { unsubscribe };
    },
  }));
  return {
    watchValue,
    unsubscribe,
    emit: (status) => act(() => next({ value: { status } })),
  };
}

let root, container, child, parent;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  child = storage();
  parent = storage();
  useContextPapi.mockReturnValue({
    api: {
      query: {
        ChildBounties: { ChildBounties: child },
        Bounties: { Bounties: parent },
      },
    },
    checkPallet: () => true,
  });
  useOnchainData.mockReturnValue({
    parentBountyId: 0,
    index: 0,
    state: { state: "Added" },
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("uses a single subscription for child 0 and checks the curator of parent 0", async () => {
  act(() => root.render(<Sidebar />));
  expect(child.watchValue).toHaveBeenCalledWith(0, 0, { at: "best" });
  child.emit({ type: "Added" });
  expect(parent.watchValue).toHaveBeenCalledWith(0, { at: "best" });
  parent.emit({ type: "Active", value: { curator: "Bob" } });
  expect(container.querySelector("button").disabled).toBe(true);
  parent.emit({ type: "Active", value: { curator: "Alice" } });
  expect(container.querySelector("button").disabled).toBe(false);
  child.emit({ type: "CuratorProposed" });
  await vi.waitFor(() => expect(parent.unsubscribe).toHaveBeenCalledOnce());
  expect(container.textContent).toBe("Accept");
  child.emit({ type: "PendingPayout" });
  expect(container.textContent).toBe("Claim");
  expect(child.watchValue).toHaveBeenCalledOnce();
  useOnchainData.mockReturnValue({
    parentBountyId: 0,
    index: 0,
    state: { state: "Claimed" },
  });
  act(() => root.render(<Sidebar />));
  await vi.waitFor(() => expect(child.unsubscribe).toHaveBeenCalledOnce());
  expect(container.textContent).toBe("Claimed");
});

it("never subscribes to the current storage for a historical child", () => {
  useOnchainData.mockReturnValue({
    parentBountyId: 0,
    index: 0,
    state: { state: "Claimed" },
    isFinal: true,
  });
  act(() => root.render(<Sidebar />));
  expect(child.watchValue).not.toHaveBeenCalled();
  expect(container.textContent).toBe("Claimed");
});
