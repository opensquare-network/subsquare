// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import ItemsList from "./itemsList";

const payoutIds = Array.from({ length: 21 }, (_, i) => i);
const statistics = { payouts: payoutIds.map((i) => [i, i, `${i}.50`]) };
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ statistics }),
}));
vi.mock("next-common/context/post", () => ({
  usePost: () => ({ bountyIndex: 0 }),
  usePostResource: () => ({
    capabilities: { bounty: { childPath: "multi-asset-child-bounties" } },
  }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("./columns", () => ({ childBountyColumnsDef: [] }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ loading, data }) =>
    loading ? "Loading" : data.map((item) => item.title).join(","),
}));
vi.mock("next-common/components/pagination", () => ({
  default: ({ page, onPageChange }) => (
    <button id="next" onClick={(event) => onPageChange(event, page + 1)}>
      Next
    </button>
  ),
}));

let container, root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
const render = () =>
  act(async () => root.render(<ItemsList payoutIds={payoutIds} />));
const click = (query) =>
  act(async () => container.querySelector(query).click());

it("only requests the visible page, aborts on page change and ignores late titles", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({
      result: [
        {
          index: 10,
          parentBountyId: 0,
          indexer: { blockHeight: 10 },
          title: "current",
        },
      ],
    })
    .mockReturnValueOnce(new Promise(() => {}));
  await render();
  const [path, , { signal }] = backendApi.fetch.mock.calls[0];
  expect(
    path.startsWith(
      "treasury/multi-asset-child-bounties?simple=true&ids=0_20_20",
    ),
  ).toBe(true);
  expect(new URLSearchParams(path.split("?")[1]).getAll("ids")).toHaveLength(
    10,
  );
  await click("#next");
  expect(signal.aborted).toBe(true);
  expect(container.textContent).toContain("current");
  await act(async () => pending.resolve({ result: [] }));
  expect(container.textContent).toContain("current");
  await click("#next");
  expect(container.textContent).toBe("LoadingNext");
  expect(backendApi.fetch.mock.calls[2][0]).toBe(
    "treasury/multi-asset-child-bounties?simple=true&ids=0_0_0",
  );
  act(() => root.render(null));
  expect(backendApi.fetch.mock.calls[2][2].signal.aborted).toBe(true);
});

it("can retry a failed request without changing the page", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ error: { status: 503 } })
    .mockResolvedValueOnce({
      result: [
        {
          index: 20,
          parentBountyId: 0,
          indexer: { blockHeight: 20 },
          title: "restored",
        },
      ],
    });
  await render();
  expect(container.textContent).toContain("Try again");
  await click("[role=alert] button");
  expect(container.textContent).toContain("restored");
  expect(backendApi.fetch.mock.calls[0][0]).toEqual(
    backendApi.fetch.mock.calls[1][0],
  );
});
