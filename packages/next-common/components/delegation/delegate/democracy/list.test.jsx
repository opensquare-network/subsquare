// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DelegatesRefreshProvider } from "../common/refreshContext";
import { backendApi } from "next-common/services/nextApi";
import DelegatesSection from "../delegatesSection";

let router, root, host;
const sort = vi.fn();
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Democracy: "Democracy",
  Referenda: "Referenda",
  useModuleTab: () => "Democracy",
}));
vi.mock("../common/loadable", () => ({
  default: ({ delegates, children }) => (delegates ? children : "loading"),
}));
vi.mock("../common/empty", () => ({ default: () => "empty" }));
vi.mock("../common/sortSelect", () => ({
  default: ({ setSort }) => {
    sort.mockImplementation(setSort);
    return null;
  },
}));
vi.mock("../common/searchInput", () => ({ default: () => null }));
vi.mock("../common/searchResult", () => ({ default: () => null }));
vi.mock("../referenda/members", () => ({ default: () => null }));
vi.mock(
  "next-common/components/summary/allDelegation/newDelegateButton",
  () => ({ default: () => null }),
);
vi.mock("./members", () => ({
  default: ({ delegates, page }) => (
    <output>
      {page}-{delegates[0].address}
    </output>
  ),
}));
vi.mock("@osn/icons/subsquare", () => ({ SystemPlus: () => null }));
vi.mock(
  "next-common/components/summary/democracySummaryDelegation/newDelegation",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: "div",
}));
vi.mock("next-common/components/pagination", () => ({
  default: ({ page, shallow }) => (
    <span>
      {shallow ? "shallow" : "full"}-{page}
    </span>
  ),
}));
const list = "delegation/democracy/delegates";
const result = (address) => ({
  result: { total: 45, pageSize: 18, items: [{ address }] },
});
const push = vi.fn();
async function show(query = {}) {
  router = { query, asPath: "/delegation?" + new URLSearchParams(query), push };
  await act(async () =>
    root.render(
      <DelegatesRefreshProvider>
        <DelegatesSection />
      </DelegatesRefreshProvider>,
    ),
  );
}
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("respects deep links, history and unrelated query keys without rewriting the URL", async () => {
  backendApi.fetch.mockResolvedValue(result("D"));
  const query = { type: "democracy", sort: "participation", page: "3" };
  await show(query);
  expect(push).not.toHaveBeenCalled();
  expect(host.textContent).toContain("3-Dshallow-3");
  expect(backendApi.fetch).toHaveBeenCalledWith(
    list,
    { page: 3, pageSize: 18, sort: "participation_rate" },
    { signal: expect.any(AbortSignal) },
  );
  await show({ ...query, view: "compact" });
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  await show({ ...query, page: "2" });
  expect(host.textContent).toContain("2-Dshallow-2");
  await show(query);
  expect(host.textContent).toContain("3-Dshallow-3");
  expect(push).not.toHaveBeenCalled();
  await act(async () => sort("votes"));
  expect(push).toHaveBeenCalledExactlyOnceWith(
    { query: { type: "democracy", sort: "votes" } },
    null,
    { shallow: true },
  );
});
it("keeps page 2 when page 1 returns last", async () => {
  const first = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(result("two"));
  await show();
  await show({ page: "2" });
  await act(async () => first.resolve(result("one")));
  expect(host.textContent).toContain("2-twoshallow-2");
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
});
it("allows retry after failure and distinguishes a successful empty page", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ error: { message: "unavailable" } })
    .mockResolvedValueOnce({ result: { items: [], total: 0 } });
  await show({ page: "2" });
  expect(host.querySelector("[role=alert]")).toBeTruthy();
  await act(async () => host.querySelector("button").click());
  expect(host.textContent).toContain("empty");
  expect(backendApi.fetch.mock.calls[1][1].page).toBe(2);
});
