// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AssetHubTabsProvider } from "../context/assetHubTabsProvider";
import AssetHubTabs from "../tabs";
import AssetsTransfersHistory from "./index";
import ForeignAssetsTransfersTable from "../foreignAssets/transfers";
import ProfileTransfers from "next-common/components/profile/transfers";

vi.mock("next-common/context/api", () => ({ useContextApi: () => null }));
let root, container, result, pager, wallet;
let profileAddress;
const ordinary = vi.fn(() => result);
const foreign = vi.fn(() => result);
vi.mock("next-common/utils/hooks/useTransfersHistory", () => ({
  default: (...args) => ordinary(...args),
}));
vi.mock("next-common/hooks/foreignAssets/useForeignAssetTransfers", () => ({
  default: (...args) => foreign(...args),
}));
vi.mock("next-common/context/user", () => ({
  useUser: () => ({ address: wallet }),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ symbol: "DOT", supportForeignAssets: true }),
}));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => profileAddress,
}));
vi.mock("next-common/components/profile/transfers/list", () => ({
  default: () => null,
}));
vi.mock("next-common/components/profile/transfers/useAccountTransfers", () => ({
  default: () => ({ loading: true }),
  DEFAULT_TRANSFERS_PAGE_SIZE: 25,
}));
vi.mock("next-common/utils/statescan", () => ({
  getStatescanApiDomain: () => "dot",
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => true,
}));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs }) =>
    tabs.map((tab) => (
      <section key={tab.value} id={tab.value}>
        <header>{tab.label({ active: true })}</header>
        {tab.content}
      </section>
    )),
}));
vi.mock("next-common/components/loading", () => ({ default: () => "pending" }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/pagination", () => ({ default: () => null }));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 25 }));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: function useTestPagination(total) {
    const [page, setPage] = React.useState(1);
    pager = { page, total, setPage };
    return { page, setPage, component: null };
  },
}));
vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs }) => <header>{tabs[1].label}</header>,
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data, loading, noDataText }) =>
    loading ? "waiting" : data.length ? "loaded" : noDataText,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/scrollerX", () => ({
  default: ({ children }) => children,
}));
vi.mock("../foreignAssets/transfers/columns/index", () => ({
  useForeignAssetTransfersColumnsDef: () => [],
}));
vi.mock("./columns/token", () => ({
  useAssetsTransfersHistoryTokenColumn: () => ({}),
}));
vi.mock("./columns/id", () => ({
  useAssetsTransfersHistoryIdColumn: () => ({}),
}));
vi.mock("./columns/from", () => ({
  useAssetsTransfersHistoryFromColumn: () => ({}),
}));
vi.mock("./columns/to", () => ({
  useAssetsTransfersHistoryToColumn: () => ({}),
}));
vi.mock("./columns/timeAge", () => ({
  useAssetsTransfersHistoryTimeAgeColumn: () => ({}),
}));
vi.mock("./columns/amount", () => ({
  useAssetsTransfersHistoryAmountColumn: () => ({}),
}));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  wallet = "wallet";
  result = { value: [{}], total: 63, loading: false, error: null };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function show(Table, address) {
  act(() =>
    root.render(
      <AssetHubTabsProvider>
        <AssetHubTabs address={address || wallet}>
          <div />
          <Table address={address} />
        </AssetHubTabs>
      </AssetHubTabsProvider>,
    ),
  );
}
const label = () => container.querySelector("header").textContent;

const tables = [
  ["ordinary", AssetsTransfersHistory, ordinary],
  ["foreign", ForeignAssetsTransfersTable, foreign],
];

it.each(tables)(
  "keeps the %s count during pagination and errors, then accepts zero",
  (_, Table, query) => {
    show(Table, "alice");
    expect(label()).toBe("Transfers63");
    result = { value: [], total: 0, loading: true, error: null };
    act(() => pager.setPage(3));
    expect(query).toHaveBeenLastCalledWith("alice", 2, 25);
    expect(pager.total).toBe(63);
    expect(label()).toBe("Transfers63");
    result = { ...result, loading: false, error: new Error("offline") };
    show(Table, "alice");
    expect(container.textContent).toContain("Failed to load transfers");
    expect(pager.total).toBe(63);
    expect(label()).toBe("Transfers63");
    result = { ...result, error: null };
    show(Table, "alice");
    expect(pager.total).toBe(0);
    expect(label()).toBe("Transfers0");
    expect(container.textContent).toContain("No data");
  },
);

it("uses the wallet for foreign transfers only when no address is supplied", () => {
  show(ForeignAssetsTransfersTable);
  expect(foreign).toHaveBeenLastCalledWith("wallet", 0, 25);
  show(ForeignAssetsTransfersTable, "profile");
  expect(foreign).toHaveBeenLastCalledWith("profile", 0, 25);
});

it("isolates profile totals and distinguishes pending, failed and empty histories", () => {
  const showProfile = (address) => {
    profileAddress = address;
    act(() => root.render(<ProfileTransfers />));
  };
  const count = (id) => container.querySelector(`#${id} header`).textContent;
  const empty = { value: [], total: 0, loading: false, error: null };
  foreign.mockImplementation(() => empty);
  try {
    showProfile("alice");
    expect(count("assets")).toBe("Assets63");
    expect(count("foreignAssets")).toBe("Foreign Assets0");
    result = { ...empty, loading: true };
    showProfile("bob");
    expect(count("assets")).toBe("Assetspending");
    result = { ...empty, error: new Error("offline") };
    showProfile("bob");
    expect(count("assets")).toBe("Assets-");
    expect(count("foreignAssets")).toBe("Foreign Assets0");
  } finally {
    foreign.mockImplementation(() => result);
  }
});

it.each(tables)(
  "starts a fresh %s pager for a different account",
  (_, Table, query) => {
    show(Table, "alice");
    act(() => pager.setPage(3));
    result = { value: [], total: 0, loading: true, error: null };
    query.mockClear();
    show(Table, "bob");
    expect(query.mock.calls[0]).toEqual(["bob", 0, 25]);
    expect(label()).not.toContain("63");
    expect(pager.total).toBe(0);
    result = { ...result, loading: false, error: new Error("offline") };
    show(Table, "bob");
    expect(label()).toBe("Transfers-");
    expect(container.textContent).toContain("Failed to load transfers");
    result = { value: [], total: 0, loading: false, error: null };
    show(Table, "bob");
    expect(label()).toBe("Transfers0");
  },
);
