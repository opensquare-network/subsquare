// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import businessCategory from "next-common/utils/consts/business/category";
import List from "./list";

vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("../../styled/flex", () => ({ default: "div" }));
vi.mock("../../loading", () => ({ default: () => "Loading" }));
vi.mock("../../detail/common/detailUnavailable", () => ({
  default: () => "Unavailable",
}));
vi.mock("../../commentList", () => ({ default: () => "Comments" }));
vi.mock("../../postList", () => ({
  default: ({ category }) => `Generic ${category}`,
}));
vi.mock("../../postList/discussionPostList", () => ({
  default: () => "Discussions",
}));

const category = {
  id: "posts",
  categoryName: "Discussions",
  categoryId: businessCategory.discussions,
  routePath: "discussions",
  apiPath: "posts",
  formatter: (chain, item) => `${chain} ${item.title}`,
};

function response(page = 1) {
  return {
    result: {
      items: [{ title: `Post ${page}` }],
      page,
      pageSize: 10,
      total: 12,
    },
  };
}

function TestList({ title, titleCount, link, items, pagination }) {
  return (
    <button onClick={(event) => pagination.onPageChange(event, 2)}>
      {title} {titleCount} {link} {items[0]} {pagination.page}
    </button>
  );
}

let container, root;
async function render(secondCategory, postListLoaders) {
  await act(async () => {
    root.render(
      <List
        id="alice"
        secondCategory={secondCategory}
        postListLoaders={postListLoaders}
      />,
    );
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  nextApi.fetch.mockResolvedValue(response());
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("starts only the selected loader alongside the request and preserves pagination", async () => {
  const chunk = Promise.withResolvers();
  const data = Promise.withResolvers();
  const load = vi.fn(() => chunk.promise);
  const unused = vi.fn();
  nextApi.fetch.mockReturnValueOnce(data.promise);
  await render(category, { [category.categoryId]: load, other: unused });
  expect(load).toHaveBeenCalledTimes(1);
  expect(unused).not.toHaveBeenCalled();
  expect(nextApi.fetch).toHaveBeenCalledWith(
    "users/alice/posts",
    { page: 1, pageSize: 10 },
    expect.anything(),
  );
  await act(async () => data.resolve(response()));
  expect(container.textContent).toBe("Loading");
  await act(async () => chunk.resolve({ default: TestList }));
  expect(container.textContent).toBe(
    "Discussions 12 /discussions polkadot Post 1 1",
  );
  nextApi.fetch.mockResolvedValueOnce(response(2));
  await act(async () => container.querySelector("button").click());
  expect(nextApi.fetch.mock.lastCall[1]).toEqual({ page: 2, pageSize: 10 });
  expect(container.textContent).toBe(
    "Discussions 12 /discussions polkadot Post 2 2",
  );
});

it("aborts a superseded request and ignores a late module after switching categories", async () => {
  const late = Promise.withResolvers();
  await render(category, { [category.categoryId]: () => late.promise });
  const { signal } = nextApi.fetch.mock.lastCall[2];
  await render({ ...category, id: "comments", apiPath: "comments" });
  await act(async () => vi.dynamicImportSettled());
  expect(signal.aborted).toBe(true);
  expect(container.textContent).toBe("Comments");
  await act(async () => late.resolve({ default: TestList }));
  expect(container.textContent).toBe("Comments");
});

it("uses the default list or the generic fallback when no extension matches", async () => {
  await render(category);
  await act(async () => vi.dynamicImportSettled());
  expect(container.textContent).toBe("Discussions");
  await render({ ...category, categoryId: "unknown" });
  await act(async () => vi.dynamicImportSettled());
  expect(container.textContent).toBe("Generic Discussions");
});

it("shows the unavailable state for failed data or component loads", async () => {
  nextApi.fetch.mockResolvedValueOnce({ error: { status: 503 } });
  await render(category, {
    [category.categoryId]: async () => ({ default: TestList }),
  });
  expect(container.textContent).toBe("Unavailable");
  const error = new Error("Chunk failed");
  vi.spyOn(console, "error").mockImplementation(() => {});
  await render(category, {
    [category.categoryId]: () => Promise.reject(error),
  });
  expect(console.error).toHaveBeenCalledWith(error);
  expect(container.textContent).toBe("Unavailable");
});
