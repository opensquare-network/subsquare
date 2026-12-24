// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import RecentProposalTemplate from "./recentProposalTemplate";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/services/serverSide/recentProposals", () => ({
  recentProposalFetchParams: { pageSize: 10, simple: true },
}));
vi.mock("next-common/utils", () => ({ cn: (...args) => args.join(" ") }));
vi.mock("next-common/components/styled/containers/accordionCard", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "section",
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs, onTabClick }) =>
    tabs.map((tab) => (
      <button key={tab.value} onClick={() => onTabClick(tab)}>
        {tab.label}
      </button>
    )),
}));
vi.mock("next-common/components/dataList", () => ({
  default: ({ loading, rows }) => <output>{loading ? "loading" : rows}</output>,
}));
vi.mock("next-common/components/pagination", () => ({
  default: ({ page, onPageChange }) =>
    [1, 2, 3].map((n) => (
      <button key={n} disabled={page === n} onClick={(e) => onPageChange(e, n)}>
        {n}
      </button>
    )),
}));

let root, container, requests;

function result(page, title) {
  return { page, total: 30, items: [{ title }] };
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  requests = [];
  backendApi.fetch.mockImplementation(() => {
    const request = Promise.withResolvers();
    requests.push(request);
    return request.promise;
  });
  container = document.createElement("div");
  root = createRoot(container);
  const table = {
    activeCount: 30,
    columns: [{ cellRender: (item) => item.title }],
  };
  const items = [
    {
      ...table,
      name: "All",
      api: { path: "/referenda", initData: result(1, "SSR") },
    },
    {
      ...table,
      name: "Root",
      api: { path: "/referenda", params: { track: 0 } },
    },
  ];
  act(() =>
    root.render(<RecentProposalTemplate activeCount={30} items={items} />),
  );
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function activePanel() {
  return container.querySelector(".\\!block");
}

function click(label) {
  const scope = typeof label === "number" ? activePanel() : container;
  const button = [...scope.querySelectorAll("button")].find(
    (item) => item.textContent === String(label),
  );
  act(() => button.click());
}

function expectPage(page, title) {
  expect(activePanel().querySelector("button:disabled").textContent).toBe(
    String(page),
  );
  expect(activePanel().querySelector("output").textContent).toBe(title);
}

it("uses SSR data and fetches a lazy tab only once across switches while pending", async () => {
  expectPage(1, "SSR");
  expect(backendApi.fetch).not.toHaveBeenCalled();
  click("Root");
  expect(backendApi.fetch).toHaveBeenCalledWith("/referenda", {
    track: 0,
    page: 1,
    pageSize: 10,
    simple: true,
  });
  click("All");
  click("Root");
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  await act(async () => requests[0].resolve({ result: result(1, "Root 1") }));
  expectPage(1, "Root 1");
});

it("keeps the newest page when an older request finishes last", async () => {
  click(2);
  click(3);
  expect(backendApi.fetch.mock.calls.map(([, params]) => params.page)).toEqual([
    2, 3,
  ]);
  await act(async () => requests[1].resolve({ result: result(3, "All 3") }));
  expectPage(3, "All 3");
  await act(async () => requests[0].resolve({ result: result(2, "All 2") }));
  expectPage(3, "All 3");
});

it("allows a new visit to retry a failed initial request", async () => {
  click("Root");
  await act(async () => requests[0].resolve({ error: { status: 500 } }));
  click("All");
  click("Root");
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  await act(async () => requests[1].resolve({ result: result(1, "Root 1") }));
  expectPage(1, "Root 1");
});

it("keeps independent pages and accepts a response for a hidden tab", async () => {
  click(2);
  click("Root");
  await act(async () => requests[1].resolve({ result: result(1, "Root 1") }));
  click(3);
  expect(backendApi.fetch).toHaveBeenLastCalledWith("/referenda", {
    track: 0,
    page: 3,
    pageSize: 10,
    simple: true,
  });
  await act(async () => requests[2].resolve({ result: result(3, "Root 3") }));
  await act(async () => requests[0].resolve({ result: result(2, "All 2") }));
  expectPage(3, "Root 3");
  click("All");
  expectPage(2, "All 2");
  click("Root");
  expectPage(3, "Root 3");
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
});
