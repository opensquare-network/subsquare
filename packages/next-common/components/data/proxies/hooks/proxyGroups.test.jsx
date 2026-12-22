// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useTransformProxiesData from "./useTransformProxiesData";
import useFilterAllProxies from "./useFilterAllProxies";

let root, address, related, search, renders;
vi.mock("../../common/useSearchComponent", () => ({
  default: () => ({ search }),
}));
vi.mock("../../common/useMyRelatedSwitch", () => ({
  default: () => ({ isOn: related }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));
vi.mock("./useSearchByAddressIdentity", () => ({
  default: (term, rows) =>
    term ? rows?.filter((row) => row.delegator === term) : rows,
}));

const alice = {
  delegator: "Alice",
  delegatee: "Bob",
  proxyType: "Governance",
  delay: 0,
};
const carol = {
  delegator: "Carol",
  delegatee: "Dave",
  proxyType: "Any",
  delay: 10,
};
const data = [carol, alice, carol, { ...carol, delegatee: "Alice" }];

function Probe({ rows, loading }) {
  const groups = useTransformProxiesData(rows, loading);
  const filtered = useFilterAllProxies(
    groups.result,
    loading || groups.loading,
  );
  renders.push({ groups, ...filtered });
  return null;
}

function show(rows, loading = false) {
  renders = [];
  act(() => root.render(<Probe rows={rows} loading={loading} />));
  return renders[0];
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  related = false;
  search = "";
  address = "Alice";
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("keeps first-seen order, zero delays and repeated relationships", () => {
  show(data);
  const { filteredProxies, total } = renders.at(-1);
  expect(total).toBe(2);
  expect(filteredProxies).toEqual([
    {
      delegator: "Carol",
      items: [
        { delegatee: "Dave", proxyType: "Any", delay: 10 },
        { delegatee: "Dave", proxyType: "Any", delay: 10 },
        { delegatee: "Alice", proxyType: "Any", delay: 10 },
      ],
    },
    {
      delegator: "Alice",
      items: [{ delegatee: "Bob", proxyType: "Governance", delay: 0 }],
    },
  ]);
  expect(show(data).filteredProxies).toBe(filteredProxies);
});

it("drops stale groups, counts and rows on the first reconnect render", () => {
  show(data);
  expect(show(data, true)).toMatchObject({
    groups: { result: [], loading: true },
    filteredProxies: [],
    total: 0,
    isLoading: true,
  });
});

it("publishes the new groups and total together after reconnecting", () => {
  show(data);
  show([], true);
  const result = show([alice]);
  expect(result.total).toBe(1);
  expect(result.filteredProxies[0].delegator).toBe("Alice");
  expect(result.isLoading).toBe(false);
});

it("clears a previous snapshot for an empty or missing result", () => {
  show(data);
  expect(show([])).toMatchObject({
    total: 0,
    isLoading: false,
    filteredProxies: [],
  });
  show(data);
  expect(show(null)).toMatchObject({
    total: 0,
    isLoading: false,
    filteredProxies: [],
  });
});

it("matches either side of a proxy and keeps the full group", () => {
  related = true;
  show(data);
  expect(renders.at(-1).total).toBe(2);
  address = "Dave";
  expect(show(data).filteredProxies[0].items).toHaveLength(3);
  search = "Alice";
  expect(show(data).total).toBe(0);
  address = null;
  expect(show(data).total).toBe(1);
});

it("only changes the paging filter key for active filters", () => {
  show(data);
  const key = renders.at(-1).filterKey;
  address = "Bob";
  expect(show(data).filterKey).toBe(key);
  related = true;
  const mine = show(data).filterKey;
  expect(mine).not.toBe(key);
  address = "Alice";
  const other = show(data).filterKey;
  expect(other).not.toBe(mine);
  search = "Carol";
  expect(show(data).filterKey).not.toBe(other);
});
