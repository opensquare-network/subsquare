// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getPapi } from "next-common/services/chain/papi";
import { PapiProvider } from "next-common/context/papi";
import { TreasuryProvider } from "next-common/context/treasury";
import TreasuryAwardCountDown from "../detail/treasury/proposal/awardCountDown";
import TreasuryBurnSummary from "./burn/summary";

let root, container, endpoint;

function approvals(initial) {
  const unsubscribe = vi.fn();
  let listener;
  return {
    getValue: vi.fn(async () => []),
    watchValue: vi.fn(() => ({
      subscribe(observer) {
        listener = observer;
        observer.next({ value: initial });
        return { unsubscribe };
      },
    })),
    emit: (value) => act(() => listener.next({ value })),
    fail: () => act(() => listener.error(Error("offline"))),
    unsubscribe,
  };
}

vi.mock("react-redux", () => ({ useSelector: () => endpoint }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn((name) => ({
    api: {
      name,
      query: {
        Treasury: { Approvals: approvals([0]) },
        CommunityTreasury: { Approvals: approvals([1]) },
        FellowshipTreasury: { Approvals: approvals([0]) },
      },
    },
    client: { destroy: vi.fn() },
  })),
  getPapiPallets: async () =>
    ["Treasury", "CommunityTreasury"].map((name) => ({
      name,
      storage: { items: [{ name: "Approvals" }] },
    })),
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ proposalIndex: 0 }),
}));
vi.mock("next-common/hooks/treasury/proposal/useAwardCountDown", async () => {
  const { useTreasuryApprovals } = await import(
    "next-common/context/treasury/approvals"
  );
  return {
    default: function useAwardCountDown({ proposalIndex }) {
      const { approvalsList } = useTreasuryApprovals();
      return {
        component: approvalsList.includes(proposalIndex)
          ? "approved"
          : "pending",
      };
    },
  };
});
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: ({ children }) => children,
}));
vi.mock("./burn/summary/totalBurn", () => ({ default: () => null }));
vi.mock("./burn/summary/timeScope", () => ({ default: () => null }));
vi.mock("./burn/summary/nextBurn", async () => {
  const { useContextPapiApi } = await import("next-common/context/papi");
  return {
    default: function NextBurn() {
      return useContextPapiApi()?.name;
    },
  };
});
vi.mock("next-common/components/treasury/status/summarys/spendPeriod", () => ({
  default: () => null,
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  endpoint = "node A";
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
async function render(child, pallet, blockHash) {
  await act(async () =>
    root.render(
      <PapiProvider blockHash={blockHash}>
        <TreasuryProvider pallet={pallet}>{child}</TreasuryProvider>
      </PapiProvider>,
    ),
  );
}

it("uses the global client for burn estimates and follows endpoint changes", async () => {
  await render(<TreasuryBurnSummary />);
  expect(container.textContent).toBe("node A");
  expect(getPapi).toHaveBeenCalledOnce();
  const first = getPapi.mock.results[0].value.client;
  endpoint = "node B";
  await render(<TreasuryBurnSummary />);
  expect(container.textContent).toBe("node B");
  expect(first.destroy).toHaveBeenCalledOnce();
  expect(getPapi).toHaveBeenCalledTimes(2);
});

it("keeps the global connection across burn and both treasury approval lookups", async () => {
  await render(<TreasuryBurnSummary />);
  const { api, client } = getPapi.mock.results[0].value;
  await render(<TreasuryAwardCountDown />);
  expect(container.textContent).toBe("approved");
  const regular = api.query.Treasury.Approvals;
  expect(regular.watchValue).toHaveBeenCalledWith({ at: "best" });
  regular.emit([]);
  expect(container.textContent).toBe("pending");
  regular.emit([0]);
  expect(container.textContent).toBe("approved");
  await render(<TreasuryAwardCountDown />, "communityTreasury");
  expect(container.textContent).toBe("pending");
  const community = api.query.CommunityTreasury.Approvals;
  expect(community.watchValue).toHaveBeenCalledWith({ at: "best" });
  regular.emit([0]);
  expect(container.textContent).toBe("pending");
  community.emit([0]);
  expect(container.textContent).toBe("approved");
  community.fail();
  expect(container.textContent).toBe("pending");
  expect(getPapi).toHaveBeenCalledOnce();
  expect(client.destroy).not.toHaveBeenCalled();
  await act(async () => root.render(null));
  expect(client.destroy).toHaveBeenCalledOnce();
});

it("shares approvals until the last consumer leaves and ignores the previous endpoint", async () => {
  vi.useFakeTimers();
  await render(
    <>
      <TreasuryAwardCountDown />
      <TreasuryAwardCountDown />
    </>,
  );
  const first = getPapi.mock.results[0].value.api.query.Treasury.Approvals;
  expect(container.textContent).toBe("approvedapproved");
  expect(first.watchValue).toHaveBeenCalledOnce();
  await render(<TreasuryAwardCountDown />);
  vi.runOnlyPendingTimers();
  expect(first.unsubscribe).not.toHaveBeenCalled();
  endpoint = "node B";
  await render(<TreasuryAwardCountDown />);
  vi.runOnlyPendingTimers();
  expect(first.unsubscribe).toHaveBeenCalledOnce();
  first.emit([]);
  expect(container.textContent).toBe("approved");
});

it("skips unsupported approvals and reads historical approvals only at the supplied hash", async () => {
  await render(<TreasuryAwardCountDown />, "fellowshipTreasury");
  const { query } = getPapi.mock.results[0].value.api;
  expect(query.FellowshipTreasury.Approvals.getValue).not.toHaveBeenCalled();
  expect(query.FellowshipTreasury.Approvals.watchValue).not.toHaveBeenCalled();
  expect(container.textContent).toBe("pending");
  await render(<TreasuryAwardCountDown />, "treasury", "0x01");
  expect(query.Treasury.Approvals.getValue).toHaveBeenCalledWith({
    at: "0x01",
  });
  expect(query.Treasury.Approvals.watchValue).not.toHaveBeenCalled();
  expect(container.textContent).toBe("pending");
  await render(<TreasuryAwardCountDown />);
  expect(container.textContent).toBe("approved");
});
