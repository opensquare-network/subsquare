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
vi.mock("react-redux", () => ({ useSelector: () => endpoint }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn((name) => ({
    api: {
      name,
      query: {
        Treasury: { Approvals: { getValue: vi.fn(async () => [0]) } },
        CommunityTreasury: { Approvals: { getValue: vi.fn(async () => [1]) } },
      },
    },
    client: { destroy: vi.fn() },
  })),
  getPapiPallets: async () => [],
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
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
async function render(child, pallet) {
  await act(async () =>
    root.render(
      <PapiProvider>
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
  expect(api.query.Treasury.Approvals.getValue).toHaveBeenCalledOnce();
  await render(<TreasuryAwardCountDown />, "communityTreasury");
  expect(container.textContent).toBe("pending");
  expect(api.query.CommunityTreasury.Approvals.getValue).toHaveBeenCalledOnce();
  expect(getPapi).toHaveBeenCalledOnce();
  expect(client.destroy).not.toHaveBeenCalled();
  await act(async () => root.render(null));
  expect(client.destroy).toHaveBeenCalledOnce();
});
