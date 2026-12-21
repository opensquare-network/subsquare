// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AssetHubTabsProvider } from "../context/assetHubTabsProvider";
import AssetHubTabs from "../tabs";
import AssetsTransfersHistory from "./index";
import ForeignAssetsTransfersTable from "../foreignAssets/transfers";

let root, container, result, pager, wallet;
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
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 25 }));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: (total) => {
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

it.each([
  [AssetsTransfersHistory, ordinary],
  [ForeignAssetsTransfersTable, foreign],
])(
  "keeps a confirmed count during pagination and errors, then accepts zero for %s",
  (Table, query) => {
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
