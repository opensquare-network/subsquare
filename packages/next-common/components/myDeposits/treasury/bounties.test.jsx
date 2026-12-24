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
vi.mock("next-common/utils/post", () => ({ getTitle: (item) => item.title }));
vi.mock("next-common/components/postList/columns/title", () => ({
  getProposalPostTitleColumn: () => ({
    cellRender: (row) => (
      <a href={row.detailLink}>
        {row.index} {row.title}
      </a>
    ),
  }),
}));
vi.mock("next-common/components/tags/state/treasury", () => ({
  BountyTag: ({ state }) => <span>{state}</span>,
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

function Details({ items }) {
  return items.map((item, i) => {
    const row = tab.formatter(item);
    return (
      <div key={i}>
        {tab.columns[0].cellRender(row)}
        {tab.columns[2].cellRender(row)}
      </div>
    );
  });
}

it.each(["bounty", "curator"])(
  "keeps %s #0 linked and retries only its unavailable detail",
  async (kind) => {
    const field = kind === "bounty" ? "bond" : "curatorDeposit";
    const deposits = [
      { proposalIndex: 7, [field]: 30 },
      { proposalIndex: 0, [field]: 40 },
    ];
    await show(...(kind === "bounty" ? [deposits, []] : [[], deposits]));
    backendApi.fetch
      .mockResolvedValueOnce({ result: { title: "First", bountyIndex: 7 } })
      .mockResolvedValueOnce({ error: { status: 503 } });
    const { result } = await tab.api.fetchData();
    expect(result.items).toMatchObject(deposits);
    await act(async () => root.render(<Details items={result.items} />));
    const row = container.lastChild;
    expect(row.querySelector("a").getAttribute("href")).toBe(
      "/treasury/bounties/0",
    );
    expect(row.textContent).toContain("Details unavailable");
    const retry = row.querySelector("button");
    backendApi.fetch
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        result: { title: "Recovered", state: "Active", bountyIndex: 0 },
      });
    await act(async () => retry.click());
    expect(retry.disabled).toBe(false);
    await act(async () => retry.click());
    expect(row.textContent).toContain("0 RecoveredActive");
    expect(row.querySelector("button")).toBeNull();
    expect(container.firstChild.textContent).toContain("7 First");
    expect(requests()).toEqual(
      [7, 0, 0, 0].map((id) => `treasury/bounties/${id}`),
    );
  },
);

it("does not fetch or link an unknown index and respects a supplied bountyIndex of zero", async () => {
  await show(
    [
      { bond: 1, state: "Funded" },
      { proposalIndex: 12, bountyIndex: 0, bond: 2 },
    ],
    [],
  );
  const { result } = await tab.api.fetchData();
  expect(requests()).toEqual(["treasury/bounties/0"]);
  await act(async () => root.render(<Details items={result.items} />));
  expect(container.firstChild.querySelector("a")).toBeNull();
  expect(container.firstChild.textContent).toContain("Funded");
  expect(tab.formatter(result.items[0]).detailLink).toBeNull();
  expect(container.lastChild.querySelector("a").getAttribute("href")).toBe(
    "/treasury/bounties/0",
  );
});

it("shares a pending retry only within the original group and snapshot", async () => {
  const pending = Promise.withResolvers();
  const both = [{ proposalIndex: 0, curatorDeposit: 11 }];
  await show(bonds, both);
  backendApi.fetch
    .mockResolvedValueOnce({ error: { status: 503 } })
    .mockReturnValueOnce(pending.promise);
  const { result } = await tab.api.fetchData();
  const retry = result.items[0].retryDetail;
  expect(retry).toBeDefined();
  const first = retry.load();
  expect(retry.load()).toBe(first);
  await select(1);
  expect((await tab.api.fetchData()).result.items).toMatchObject(both);
  await select(0);
  const old = await tab.api.fetchData();
  expect(old.result.items[0].retryDetail).toBe(retry);
  await show([{ proposalIndex: 0, bond: 22 }], both);
  const current = await tab.api.fetchData();
  pending.resolve({ result: { title: "obsolete" } });
  await first;
  expect((await tab.api.fetchData()).result.items).toMatchObject([
    { bond: 22, title: "treasury/bounties/0" },
  ]);
  expect(current.result.items[0].title).not.toBe("obsolete");
  expect(requests()).toHaveLength(4);
});
