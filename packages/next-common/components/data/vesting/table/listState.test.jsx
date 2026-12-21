// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VestingExplorerTable from "./index";

let root, query, vesting, header, pager, detail;
const renders = [];

vi.mock("next/router", () => ({ useRouter: () => ({ query }) }));
vi.mock("next-common/context/vesting", () => ({
  VestingProvider: ({ children }) => children,
  useVestingContext: () => vesting,
}));
vi.mock("../context/vestPopupContext", () => ({
  VestPopupProvider: ({ children }) => children,
  useVestPopup: () => ({ visible: false }),
}));
vi.mock("../../common/useSearchComponent", () => ({
  default: () => ({ search: query.search }),
}));
vi.mock("../../common/useMyRelatedSwitch", () => ({
  default: () => ({ isOn: query.my_related === "true" }),
}));
vi.mock("../hooks/useSearchByAddressIdentity", () => ({
  // Search is debounced. The query can change before the results do.
  default: (_search, items) => items,
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "c",
}));
vi.mock("next-common/utils", () => ({
  isSameAddress: (a, b) => a === b,
}));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 2 }));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "section",
}));
vi.mock("next-common/components/styled/containers/scrollerX", () => ({
  default: "div",
}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => null }));
vi.mock("../newVest", () => ({ default: () => null }));
vi.mock("./columns", () => ({ getColumns: (sort) => sort }));
vi.mock("next-common/components/data/common/tableHeader", () => ({
  default: (props) => {
    header = props;
    return null;
  },
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: (props) => {
    renders.push(props);
    return null;
  },
}));
function Pager(props) {
  pager = props;
  return null;
}
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: function usePagination(total, pageSize) {
    const [page, setPage] = React.useState(1);
    return {
      page,
      setPage,
      component: <Pager {...{ page, setPage, total, pageSize }} />,
    };
  },
}));
vi.mock("../popup/detailPopup", () => ({
  default: (props) => {
    detail = props;
    return null;
  },
}));

function render(accounts, isLoading = false) {
  vesting = {
    ...vesting,
    data: accounts.map((account) => ({ account })),
    isLoading,
  };
  renders.length = 0;
  pager = null;
  act(() => root.render(<VestingExplorerTable />));
}

function goTo(page) {
  renders.length = 0;
  act(() => pager.setPage(page));
}

function expectRows(...accounts) {
  expect(renders.length).toBeGreaterThan(0);
  for (const { data } of renders) {
    expect(data.map((row) => row.account)).toEqual(accounts);
  }
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  query = {};
  vesting = {
    sortField: "unlockable",
    sortDirection: "desc",
    onSort: vi.fn(),
  };
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("keeps the provider's sort order and follows the selected account across updates", () => {
  render(["c", "b", "a"]);
  const { data, columnsDef } = renders.at(-1);
  expect(columnsDef).toEqual({
    sortField: "unlockable",
    sortDirection: "desc",
    onSort: vesting.onSort,
  });
  expect(data.map((row) => row.account)).toEqual(["c", "b"]);
  act(() => data[0].onCheckDetail());
  expect(detail.account).toBe("c");
  render(["a", "b", "c"]);
  expect(detail.data).toBe(vesting.data[2]);
});

it("clears rows, total and pager while reconnecting and shows the new snapshot immediately", () => {
  render(["a", "b", "c"]);
  goTo(2);
  render([], true);
  expect(header).toMatchObject({ loading: true, total: 0 });
  expect(renders[0].loading).toBe(true);
  expectRows();
  expect(pager).toBeNull();

  render(["f", "e", "d"]);
  expect(header).toMatchObject({ loading: false, total: 3 });
  expect(renders[0].loading).toBe(false);
  expect(pager.page).toBe(2);
  expectRows("d");
});

it("uses the current rows on every render, including same-size replacements", () => {
  render(["a", "b"]);
  render(["d", "c"]);
  expectRows("d", "c");
});

it("clamps rows and pager together and keeps the corrected page when the list grows", () => {
  render(["a", "b", "c", "d", "e"]);
  goTo(3);
  expectRows("e");
  render(["a", "b", "c"]);
  expect(pager).toMatchObject({ page: 2, total: 3, pageSize: 2 });
  expectRows("c");

  render(["a", "b", "c", "d", "e"]);
  expect(pager.page).toBe(2);
  expectRows("c", "d");
  render([]);
  expect(header).toMatchObject({ loading: false, total: 0 });
  expect(pager).toBeNull();
  expectRows();
});

it("resets on search and My Related changes, independent of query object identity", () => {
  const accounts = ["a", "b", "c"];
  render(accounts);
  goTo(2);
  query = {};
  render(accounts);
  expect(pager.page).toBe(2);
  expectRows("c");

  query = { search: "alice" };
  render(accounts);
  expect(pager.page).toBe(1);
  expectRows("a", "b");

  goTo(2);
  query = { ...query, my_related: "true" };
  render(accounts);
  expect(header.total).toBe(1);
  expect(pager.page).toBe(1);
  expectRows("c");
});
