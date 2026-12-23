import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Council from "./pages/council/motions";
import TechComm from "./pages/techcomm/proposals";

vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/services/list", () => ({}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ modules: {} }),
}));
vi.mock("next-common/context/treasury", () => ({
  TreasuryProvider: ({ children }) => children,
}));
vi.mock("next-common/context/collective", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/hooks/techcomm/useTechcommPallet", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/collective/useCouncilPallet", () => ({
  default: vi.fn(),
}));
vi.mock(
  "next-common/utils/viewfuncs/collective/normalizeCouncilMotionListItem",
  () => ({}),
);
vi.mock(
  "next-common/utils/viewfuncs/collective/normalizeTechCommMotionListItem",
  () => ({}),
);
vi.mock(
  "next-common/components/summary/newCouncilMotionProposalButton",
  () => ({}),
);
vi.mock("next-common/components/postList/councilMotionsPostList", () => ({
  default: () => null,
}));
vi.mock("next-common/components/postList/techCommProposalsPostList", () => ({
  default: () => null,
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ title, description, seoInfo }) =>
    [title, description, seoInfo.title, seoInfo.desc].join("|"),
}));

it("keeps the council heading in SEO and expands only the committee SEO text", () => {
  expect(renderToStaticMarkup(<Council motions={{ items: [] }} />)).toBe(
    "Council Motions|Council motions|Council Motions|Council Motions",
  );
  expect(renderToStaticMarkup(<TechComm proposals={{ items: [] }} />)).toBe(
    "Tech. Comm. Proposals|Technical committee proposals|Technical Committee Proposals|Technical Committee Proposals",
  );
});
