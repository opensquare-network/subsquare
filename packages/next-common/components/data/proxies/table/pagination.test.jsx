// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProxyExplorerTable from "./index";
import MyReceived from "next-common/components/myProxies/received";
import ProfileReceived from "next-common/components/profile/proxy/received";

let root, container, list, pager, query, renders;
const rows = Array.from({ length: 5 }, (_, i) => ({
  delegator: String(i),
  items: [{ delegatee: "Bob", delay: i }],
}));

vi.mock("next/router", () => ({ useRouter: () => ({ query }) }));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/utils", () => ({
  cn: () => "",
  isSameAddress: (a, b) => a === b,
}));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 2 }));
vi.mock("next-common/components/data/context/allProxies", () => ({
  useAllProxiesContext: () => list,
}));
vi.mock("next-common/components/myProxies/context/received", () => ({
  useReceivedProxiesContext: () => list,
}));
vi.mock("next-common/components/profile/proxy/context/received", () => ({
  useReceivedProxiesContext: () => list,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "section",
}));
vi.mock("next-common/components/data/common/tableHeader", () => ({
  default: () => null,
}));
vi.mock("../../common/useSearchComponent", () => ({
  default: () => ({ search: query.search }),
}));
vi.mock("../../common/useMyRelatedSwitch", () => ({
  default: () => ({ isOn: query.related }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "Bob",
}));
vi.mock("../hooks/useSearchByAddressIdentity", () => ({
  default: (_, data) => data,
}));
vi.mock("./columns", () => ({ desktopColumns: [], mobileColumns: [] }));
vi.mock("next-common/components/profile/proxy/common/headerPrompt", () => ({
  default: () => null,
}));
vi.mock("next-common/components/myProxies/common/columns", () => ({
  delegatorColumn: {},
  typeColumn: {},
  useDelayBlockOrTimeColumn: () => ({}),
}));
vi.mock("next-common/components/profile/proxy/common/columns", () => ({
  delegatorColumn: {},
  typeColumn: {},
  useDelayBlockOrTimeColumn: () => ({}),
}));
vi.mock("next-common/components/dataList/treeList", () => ({ default: Table }));
vi.mock("next-common/components/dataList", () => ({ MapDataList: Table }));
function Table(props) {
  renders.push(props);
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
function Pager(props) {
  pager = props;
  return null;
}
function show(Component, data = rows, status = {}) {
  renders = [];
  pager = null;
  list = { data, total: data.length, loading: false, ...status };
  act(() => root.render(<Component />));
}
function go(page) {
  renders = [];
  act(() => pager.setPage(page));
}
function expectRows(expected) {
  expect(renders.length).toBeGreaterThan(0);
  for (const { data } of renders) expect(data).toEqual(expected);
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  query = {};
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

for (const [name, Component] of [
  ["explorer", ProxyExplorerTable],
  ["account", MyReceived],
  ["profile", ProfileReceived],
]) {
  it(`${name} corrects an out-of-range page before displaying the new rows`, () => {
    show(Component);
    go(3);
    show(Component, rows.slice(0, 1));
    expect(pager).toMatchObject({ page: 1, total: 1 });
    expectRows([rows[0]]);
    show(Component);
    expectRows(rows.slice(0, 2));
  });
  it(`${name} hides old rows while loading and keeps a valid page after reconnect`, () => {
    show(Component);
    go(2);
    show(Component, [], { loading: true });
    expectRows([]);
    expect(pager).toBeNull();
    show(Component, rows.slice(0, 3));
    expectRows([rows[2]]);
    expect(pager.page).toBe(2);
  });
  it(`${name} distinguishes a failed query from a confirmed empty list`, () => {
    show(Component);
    go(3);
    show(Component, [], { failed: true });
    expect(container.querySelector("[role=alert]").textContent).toBe(
      "Failed to load proxies.",
    );
    expect(pager).toBeNull();
    show(Component, []);
    expectRows([]);
    expect(pager).toBeNull();
    expect(container.querySelector("[role=alert]")).toBeNull();
  });
}

it("resets both layouts on actual filter changes and keeps stable tree rows on unrelated renders", () => {
  show(ProxyExplorerTable);
  go(3);
  const previous = renders.at(-1).data;
  query = { unrelated: "value" };
  show(ProxyExplorerTable);
  expect(pager.page).toBe(3);
  expect(renders).toHaveLength(2);
  for (const table of renders) {
    expect(table.treeKey).toBe("items");
    expect(table.data).toBe(previous);
  }
  query = { search: "Alice" };
  show(ProxyExplorerTable);
  expectRows(rows.slice(0, 2));
  expect(pager.page).toBe(1);
  go(2);
  query = { ...query, related: true };
  show(ProxyExplorerTable);
  expect(pager.page).toBe(1);
});
