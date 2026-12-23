// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import { usePageProps } from "next-common/context/page";
import nextApi from "next-common/services/nextApi";
import Web2Profile from "./web2Profile";

vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("next-common/utils/viewfuncs/discussion/normalizePaListItem", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/layout/ProfileLayout", () => ({
  default: ({ header, children }) => (
    <>
      {header}
      {children}
    </>
  ),
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs }) =>
    tabs.map((tab) => (
      <a key={tab.value} href={tab.url} aria-current={tab.active}>
        {tab.label} {tab.activeCount}
      </a>
    )),
}));
vi.mock("./header", () => ({ default: () => null }));
vi.mock("./header/context/profileUserInfoContext", () => ({
  PublicProfileUserProvider: ({ children }) => children,
}));
vi.mock("./bio/bioContainer", () => ({ default: () => null }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("../styled/flex", () => ({ default: "div" }));
vi.mock("../loading", () => ({ default: () => "Loading" }));
vi.mock("../detail/common/detailUnavailable", () => ({
  default: () => "Unavailable",
}));
vi.mock("../postList", () => ({ default: () => "Generic list" }));
vi.mock("../postList/discussionPostList", () => ({
  default: ({ items, pagination }) => (
    <button onClick={(event) => pagination.onPageChange(event, 2)}>
      Discussion {items[0].detailLink} page {pagination.page}
    </button>
  ),
}));
vi.mock("../commentList", () => ({
  default: ({ items, pagination }) =>
    `Comment ${items[0].content} page ${pagination.page}`,
}));

let container, root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  nextApi.fetch.mockImplementation(async (path, { page }) => ({
    result: {
      items: [path.endsWith("/posts") ? { postUid: 42 } : { content: "Hello" }],
      page,
      pageSize: 10,
      total: 12,
    },
  }));
});
afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function render(userSummary, ...segments) {
  usePageProps.mockReturnValue({
    id: "ousman",
    user: { username: "Ousman" },
    userSummary,
    route: "",
  });
  useRouter.mockReturnValue({ query: { params: ["ousman", ...segments] } });
  await act(async () => root.render(<Web2Profile />));
  await act(async () => vi.dynamicImportSettled());
  return container.innerHTML;
}

it("renders the public username and only the two user-based Posted categories", async () => {
  const html = await render({ discussions: 1, comments: 0 });
  expect(html).toContain("Ousman");
  expect(html).toContain("Posted");
  expect(html).toContain("/user/ousman/posted/discussions");
  expect(html).toContain("/user/ousman/posted/comments");
  expect(html).toContain("Posts 1");
  expect(html).toContain("Comments 0");
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(nextApi.fetch.mock.lastCall[0]).toBe("users/ousman/posts");
  expect(html).toContain("Discussion /posts/42 page 1");
});

it("defaults to the first nonempty list and honors explicit shallow navigation even for an empty tab", async () => {
  const counts = { discussions: 0, comments: 2 };
  expect(await render(counts)).toContain("Comment Hello page 1");
  expect(nextApi.fetch.mock.lastCall[0]).toBe("users/ousman/comments");
  expect(await render(counts, "posted", "discussions")).toContain(
    "Discussion /posts/42 page 1",
  );
  await act(async () => container.querySelector("button").click());
  expect(container.textContent).toContain("Discussion /posts/42 page 2");
  expect(await render({}, "posted", "comments")).toContain(
    "Comment Hello page 1",
  );
  expect(nextApi.fetch.mock.lastCall[1]).toEqual({ page: 1, pageSize: 10 });
  expect(await render({})).toContain("Discussion /posts/42 page 1");
});
