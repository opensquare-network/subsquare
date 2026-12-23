import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useArticleMenu } from "next-common/components/articleMoreMenu/slot";
import BountyPage from "./pages/treasury/bounties/[id]";

vi.mock("next-common/services/serverSide/bounty", () => ({
  getBountyServerSideProps: vi.fn(),
}));
vi.mock("next-common/components/pages/components/bounty/detailPage", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/context/bountyAppendants", () => ({
  BountyAppendantsProvider: ({ children }) => children,
}));
vi.mock("next-common/noSima/context/postActionsProvider", () => ({
  default: () => null,
}));
vi.mock("next-common/components/pages/components/bounty/sidebar", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/pages/components/tabs/treasuryBountiesDetailMultiTabs",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/articleMoreMenu/treasuryBountyArticleMoreMenu",
  () => ({ default: () => "Bounty actions" }),
);
vi.mock("next-common/components/detail/treasury/bounty", () => ({
  default: MenuProbe,
}));
vi.mock("next-common/components/appendants/bounty", () => ({
  default: MenuProbe,
}));

function MenuProbe() {
  const Menu = useArticleMenu();
  return Menu ? <Menu /> : "Default actions";
}

it("scopes the bounty menu to the article and leaves appendants alone", () => {
  expect(renderToStaticMarkup(<BountyPage detail={{ bountyIndex: 0 }} />)).toBe(
    "Bounty actionsDefault actions",
  );
});
