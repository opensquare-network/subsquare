// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PapiProvider, useContextPapi } from "next-common/context/papi";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";
import { useChildBountyStatus } from "next-common/components/treasury/childBounty/useChildBountyStatus";
import Bounties from "./pages/treasury/bounties";
import MultiAssetBounties from "./pages/treasury/multi-asset-bounties";
import ChildBounty from "./pages/treasury/child-bounties/[id]";

let endpoint, root, container;
vi.mock("react-redux", () => ({ useSelector: () => endpoint }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(),
  getPapiPallets: vi.fn(async () => [
    { name: "ChildBounties", storage: { items: [{ name: "ChildBounties" }] } },
  ]),
}));
vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/services/serverSide", () => ({
  fetchMenuActiveCountsProps: vi.fn(),
}));
vi.mock("next-common/services/list", () => ({ fetchList: vi.fn() }));
vi.mock("next-common/services/nextApi", () => ({ backendApi: {} }));
vi.mock("next-common/services/serverSide/childBounty", () => ({
  getChildBountyServerSideProps: vi.fn(),
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ summary }) => summary,
}));
vi.mock("next-common/components/postList/treasyrybountiesPostList", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/postList/multiAssetBountiesPostList", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/utils/viewfuncs/treasury/normalizeBountyListItem", () => ({
  default: vi.fn(),
}));
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeMultiAssetBountyListItem",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/components/treasury/bounty/bountyCardSection", () => ({
  default: vi.fn(),
}));
vi.mock(
  "next-common/components/treasury/multiAssetBounty/bountyCardSection",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/components/treasury/bounty/newBountyButton", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/treasury/bounty/summaryPanel", () => ({
  default: Summary,
}));
vi.mock(
  "next-common/components/treasury/multiAssetBounty/summaryPanel",
  () => ({ default: Summary }),
);
vi.mock(
  "next-common/components/pages/components/childBounty/detailPage",
  () => ({ default: ({ children }) => children }),
);
vi.mock("next-common/components/detail/treasury/childBounty", () => ({
  default: () => null,
}));
vi.mock("next-common/components/pages/components/childBounty/sidebar", () => ({
  default: function Sidebar() {
    const status = useChildBountyStatus(0, 0);
    return <span>{status?.type}</span>;
  },
}));
vi.mock(
  "next-common/components/pages/components/tabs/treasuryChildBountiesDetailMultiTabs",
  () => ({ default: () => null }),
);
vi.mock("next-common/noSima/context/postActionsProvider", () => ({
  default: vi.fn(),
}));

function Summary() {
  const { api } = useContextPapi();
  return <span>{api?.name}</span>;
}

function connection(name) {
  const unsubscribe = vi.fn();
  const watchValue = vi.fn(() => ({
    subscribe({ next }) {
      next({ value: { status: { type: name } } });
      return { unsubscribe };
    },
  }));
  const client = { destroy: vi.fn() };
  const api = {
    name,
    query: { ChildBounties: { ChildBounties: { watchValue } } },
  };
  getPapi.mockReturnValueOnce({ api, client });
  return { client, watchValue, unsubscribe };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function render(Page, node) {
  endpoint = node;
  await act(async () =>
    root.render(
      <PapiProvider>
        <Page inactiveBounties={{ items: [] }} />
      </PapiProvider>,
    ),
  );
  expect(container.textContent).toBe(node);
}

it("shares one selected client across bounty lists and child status subscriptions", async () => {
  const first = connection("A");
  await render(Bounties, "A");
  await render(MultiAssetBounties, "A");
  await render(ChildBounty, "A");
  expect(first.watchValue).toHaveBeenCalledWith(0, 0, { at: "best" });
  expect(getPapi).toHaveBeenCalledOnce();
  expect(getPapiPallets).toHaveBeenCalledOnce();

  const second = connection("B");
  await render(ChildBounty, "B");
  await vi.waitFor(() => expect(first.unsubscribe).toHaveBeenCalledOnce());
  expect(first.client.destroy).toHaveBeenCalledOnce();
  await render(Bounties, "B");
  await vi.waitFor(() => expect(second.unsubscribe).toHaveBeenCalledOnce());
  expect(second.client.destroy).not.toHaveBeenCalled();
  expect(getPapi).toHaveBeenCalledTimes(2);
  expect(getPapiPallets).toHaveBeenCalledTimes(2);
});
