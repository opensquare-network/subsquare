import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import { usePageProps } from "next-common/context/page";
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
vi.mock("./posted/list", () => ({
  default: ({ id, secondCategory }) => `users/${id}/${secondCategory.apiPath}`,
}));

function render(userSummary, ...segments) {
  usePageProps.mockReturnValue({
    id: "ousman",
    user: { username: "Ousman" },
    userSummary,
    route: "",
  });
  useRouter.mockReturnValue({ query: { params: ["ousman", ...segments] } });
  return renderToStaticMarkup(<Web2Profile />);
}

it("renders the public username and only the two user-based Posted categories", () => {
  const html = render({ discussions: 1, comments: 0 });
  expect(html).toContain("Ousman");
  expect(html).toContain("Posted");
  expect(html).toContain("/user/ousman/posted/discussions");
  expect(html).toContain("/user/ousman/posted/comments");
  expect(html).toContain("Posts 1");
  expect(html).toContain("Comments 0");
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(html).toContain("users/ousman/posts");
});

it("defaults to the first nonempty list and honors explicit shallow navigation even for an empty tab", () => {
  const counts = { discussions: 0, comments: 2 };
  expect(render(counts)).toContain("users/ousman/comments");
  expect(render(counts, "posted", "discussions")).toContain(
    "users/ousman/posts",
  );
  expect(render({}, "posted", "comments")).toContain("users/ousman/comments");
  expect(render({})).toContain("users/ousman/posts");
});
