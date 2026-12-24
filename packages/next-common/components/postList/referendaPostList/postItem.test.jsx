import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NextLink from "next/link";
import PostItemTitle from "../common/postItemTitle";
import PostItem from "./postItem";

vi.mock("next/link", () => ({
  default: vi.fn(({ href, children }) => <a href={href}>{children}</a>),
}));
vi.mock("next-common/utils", () => ({
  cn: () => "",
  isExternalLink: () => false,
}));
vi.mock("next-common/components/reasonLink", () => ({ default: () => null }));
vi.mock("../common", async () => ({
  PostItemTitle: (await import("../common/postItemTitle")).default,
  PostItemLayout: ({ header }) => header,
  PostItemUser: "span",
  PostItemTrack: "span",
  PostItemTime: "span",
  PostItemCommentCount: "span",
  PostItemVotesSummaryImpl: "span",
  PostItemParentIndex: "span",
  PostItemLabel: "span",
  PostItemMalicious: "span",
  PostItemAISummary: "span",
  PostItemBanner: "span",
}));
vi.mock("./titleValue", () => ({ default: () => null }));
vi.mock("./elapseIcon", () => ({ default: "span" }));
vi.mock("../myVoteMark/referenda", () => ({ default: "span" }));
vi.mock("../../styled/flex", () => ({ default: "div" }));
vi.mock("../../tags/state/gov2", () => ({ Gov2ReferendaTag: "span" }));
vi.mock("../../gov2/referendum/enactmentErrorWarning", () => ({
  EnactmentErrorIndicator: "span",
}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps OpenGov titles clickable without starting a viewport prefetch", () => {
  const data = { index: 0, title: " Vote ", detailLink: "/referenda/0" };
  const html = renderToStaticMarkup(<PostItem data={data} />);
  expect(html).toContain("#0</span>");
  expect(NextLink.mock.lastCall[0]).toMatchObject({
    href: "/referenda/0",
    prefetch: false,
    children: "Vote",
  });
});

it("leaves the Next.js prefetch default intact for other list titles", () => {
  renderToStaticMarkup(<PostItemTitle href="/posts/7" />);
  expect(NextLink.mock.lastCall[0].prefetch).toBeUndefined();
});
