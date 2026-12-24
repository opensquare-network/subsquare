// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { request } from "graphql-request";
import { MapDataList } from "next-common/components/dataList";
import ProfileStaking from "./index";
import StakingNominationsList from "./nominations";

vi.mock("graphql-request", () => ({ gql: String.raw, request: vi.fn() }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => "alice",
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => settings,
  useChain: () => "polkadot",
}));
vi.mock("next-common/utils/statescan", () => ({
  getStatescanDomain: () => "polkadot",
}));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 25 }));
vi.mock("next-common/utils", () => ({
  cn: (...classes) => classes.filter(Boolean).join(" "),
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock("next-common/components/valueDisplay", () => ({ default: () => null }));
vi.mock("next-common/components/duration", () => ({ default: () => null }));
vi.mock("next-common/components/tooltip", () => ({ default: () => null }));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: () => null,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs, activeTabValue, onTabClick }) =>
    tabs.map((tab) => (
      <button key={tab.value} onClick={() => onTabClick(tab)}>
        {tab.label({ active: activeTabValue === tab.value })}
      </button>
    )),
}));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: function usePaginationComponent() {
    const [page, setPage] = React.useState(1);
    return {
      page,
      component: <button onClick={() => setPage(page + 1)}>Page {page}</button>,
    };
  },
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: vi.fn(({ data, loading, noDataText }) => {
    if (loading) {
      return "Loading";
    }
    return data.length ? data.map((row) => row.address ?? row.era) : noDataText;
  }),
}));

let settings, container, root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  settings = {
    graphqlApiSubDomain: "relay",
    assethubMigration: { graphqlApiSubDomain: "hub" },
  };
  container = document.createElement("div");
  root = createRoot(container);
  request.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function show(address = "alice") {
  return act(async () =>
    root.render(<StakingNominationsList address={address} />),
  );
}

function click(label) {
  const button = [...container.querySelectorAll("button")].find(
    (element) => element.textContent === label,
  );
  expect(button).toBeDefined();
  return act(async () => button.click());
}

function nominations(address) {
  return { stakingNominations: { validators: [{ address }] } };
}

it("loads nominations only on first visit and keeps both the result and rewards page", async () => {
  request.mockImplementation(async (_, query, { offset }) =>
    query.includes("GetAccountStakingRewards")
      ? { stakingRewards: { items: [{ era: 100 + offset }], total: 60 } }
      : nominations("validator"),
  );

  await act(async () => root.render(<ProfileStaking />));
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    "https://hub.statescan.io/graphql",
    expect.stringContaining("GetAccountStakingRewards"),
    { address: "alice", limit: 25, offset: 0 },
  );
  await click("Page 1");
  expect(container.textContent).toContain("125");
  await click("Nominations");
  expect(request).toHaveBeenLastCalledWith(
    "https://hub.statescan.io/graphql",
    expect.stringContaining("GetAccountStakingNominations"),
    { address: "alice" },
  );
  expect(container.textContent).toContain("validator");
  await click("Rewards");
  expect(container.textContent).toContain("Page 2");
  expect(container.textContent).toContain("125");
  await click("Nominations");
  expect(container.textContent).toContain("validator");
  expect(request).toHaveBeenCalledTimes(3);
});

it("shows failure instead of empty nominations and retries the same request", async () => {
  const retry = Promise.withResolvers();
  request
    .mockRejectedValueOnce(new Error("503"))
    .mockReturnValueOnce(retry.promise);
  await show();
  expect(container.textContent).toContain("Failed to load nominations");
  expect(container.textContent).not.toContain("No nominations");
  await click("Retry");
  expect(container.textContent).toBe("Loading");
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1]).toEqual(request.mock.calls[0]);
  await act(async () => retry.resolve(nominations("recovered")));
  expect(container.textContent).toBe("recovered");
});

it.each([null, { validators: [] }])(
  "accepts an empty success (%j)",
  async (stakingNominations) => {
    request.mockResolvedValueOnce({ stakingNominations });
    await show();
    expect(container.textContent).toBe("No nominations");
  },
);

it("does not treat a missing GraphQL result as a successful empty list", async () => {
  request.mockResolvedValueOnce({});
  await show();
  expect(container.textContent).toContain("Failed to load nominations");
});

it("ignores a previous address arriving after the current address", async () => {
  const first = Promise.withResolvers();
  request
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(nominations("current"));
  await show("alice");
  await show("bob");
  await act(async () => first.resolve(nominations("stale")));
  expect(container.textContent).toBe("current");
});

it("ignores late success and failure while revisiting the same address", async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const latest = Promise.withResolvers();
  request
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(latest.promise);
  await show("alice");
  await show("bob");
  await show("alice");
  await act(async () => first.resolve(nominations("stale")));
  expect(container.textContent).toBe("Loading");
  await act(async () => latest.resolve(nominations("new")));
  await act(async () => second.reject(new Error("503")));
  expect(container.textContent).toBe("new");
});

it("drops the previous domain's rows immediately and ignores a late domain response", async () => {
  const relay = Promise.withResolvers();
  request
    .mockResolvedValueOnce(nominations("old"))
    .mockReturnValueOnce(relay.promise)
    .mockResolvedValueOnce(nominations("new"));
  await show();
  settings.assethubMigration = null;
  MapDataList.mockClear();
  await show();
  expect(request).toHaveBeenLastCalledWith(
    "https://relay.statescan.io/graphql",
    expect.any(String),
    { address: "alice" },
  );
  expect(MapDataList.mock.calls[0][0]).toMatchObject({
    data: [],
    loading: true,
  });
  settings.graphqlApiSubDomain = "other";
  await show();
  await act(async () => relay.resolve(nominations("stale")));
  expect(container.textContent).toBe("new");
});

it("clears previous rows without requesting when the address or domain is missing", async () => {
  request.mockResolvedValue(nominations("old"));
  await show();
  await show(null);
  expect(container.textContent).toBe("No nominations");
  await show();
  settings = {};
  await show();
  expect(container.textContent).toBe("No nominations");
  expect(request).toHaveBeenCalledTimes(2);
});
