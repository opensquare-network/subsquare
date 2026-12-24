// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { useDepositTreasuryBountiesTab } from "./bounties";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: {
    fetch: vi.fn(async (url) => ({ result: { title: url, bond: 0 } })),
  },
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "kusama" }));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/viewfuncs/treasury/normalizeBountyListItem", () => ({
  default: (_, item) => item,
}));
vi.mock("next-common/components/postList/columns/title", () => ({
  getProposalPostTitleColumn: () => ({}),
}));
vi.mock("next-common/components/tags/state/treasury", () => ({
  BountyTag: () => null,
}));
vi.mock("next-common/components/tags/checkable", () => ({
  default: ({ checked, onClick, children, count }) => (
    <button aria-pressed={checked} onClick={onClick}>
      {children} {count}
    </button>
  ),
}));
vi.mock("../columns", () => ({ getBondBalanceColumn: () => ({}) }));

const bonds = [{ proposalIndex: 0, bond: 20 }];
const curators = [
  { proposalIndex: 7, curatorDeposit: 30 },
  { proposalIndex: 9, curatorDeposit: 40 },
];
let root, container, tab;
function Head({ bonds, curators }) {
  tab = useDepositTreasuryBountiesTab(bonds, curators);
  return tab.tableHead;
}
const show = (b, c) =>
  act(async () => root.render(<Head bonds={b} curators={c} />));
const select = (i) =>
  act(async () => container.querySelectorAll("button")[i].click());
const requests = () => backendApi.fetch.mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("counts both groups before visiting and loads only the selected deposits", async () => {
  await show(bonds, curators);
  expect(tab.activeCount).toBe(3);
  expect(container.textContent).toBe("Bounty Deposits 1Curator Deposits 2");
  expect(requests()).toEqual([]);
  const first = tab.api.fetchData();
  const repeated = tab.api.fetchData();
  expect((await first).result).toEqual({
    total: 1,
    items: [{ ...bonds[0], title: "treasury/bounties/0" }],
  });
  expect(await repeated).toEqual(await first);
  expect(requests()).toEqual(["treasury/bounties/0"]);
  await select(1);
  const { result } = await tab.api.fetchData();
  expect(result.total).toBe(2);
  expect(result.items).toMatchObject(curators);
  await select(0);
  await tab.api.fetchData();
  expect(requests()).toEqual([0, 7, 9].map((i) => `treasury/bounties/${i}`));
});

it("retains a valid selection, refreshes changed inputs and falls back when it disappears", async () => {
  await show(null, null);
  expect(tab.loading).toBe(true);
  await show([], curators);
  await tab.api.fetchData();
  await show(bonds, curators);
  expect(container.lastChild.lastChild.getAttribute("aria-pressed")).toBe(
    "true",
  );
  await tab.api.fetchData();
  expect(requests()).toHaveLength(2);
  const updated = [{ proposalIndex: 7, curatorDeposit: 80 }];
  await show(bonds, updated);
  expect((await tab.api.fetchData()).result.items).toMatchObject(updated);
  await show(bonds, []);
  expect((await tab.api.fetchData()).result.items).toMatchObject(bonds);
  expect(requests()).toEqual([7, 9, 7, 0].map((i) => `treasury/bounties/${i}`));
  await show([], []);
  expect((await tab.api.fetchData()).result).toEqual({ items: [], total: 0 });
});
