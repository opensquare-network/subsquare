// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import DepositTemplate from "./depositTemplate";
import { useDemocracyTableItems } from "./democracy";
import { useFellowshipTableItems } from "./fellowship";
import { useReferendaTableItems } from "./referenda";
import { useDepositTreasuryProposalsTab } from "./treasury/proposals";
import { useDepositTreasuryBountiesTab } from "./treasury/bounties";
import { useDepositTreasuryTipsTab } from "./treasury/tips";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/services/serverSide/recentProposals", () => ({
  recentProposalFetchParams: { pageSize: 10 },
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ decimals: 0, symbol: "DOT" }),
}));
vi.mock("next-common/utils", () => ({
  cn: (...classes) => classes.filter(Boolean).join(" "),
  toPrecision: (value) => value,
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/post", () => ({ getTitle: (item) => item.title }));
vi.mock("next/router", () => ({ useRouter: () => ({}) }));
vi.mock("next-common/context/windowSize", () => ({
  useWindowWidthContext: () => 1024,
}));
vi.mock("../styled/tabList", () => ({ GradientBlanket: () => null }));
vi.mock("../styled/layout/divider", () => ({ default: "hr" }));
vi.mock("../styled/containers/secondaryCard", () => ({
  SecondaryCard: "section",
}));
vi.mock("../styled/containers/accordionCard", () => ({
  default: ({ children }) => children,
}));
vi.mock("../tooltip", () => ({ default: ({ children }) => children }));
vi.mock("../link", () => ({ default: "a" }));
vi.mock("../loading", () => ({ default: () => null }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("../tags/checkable", () => ({ default: "button" }));
vi.mock("../tags/state/democracy", () => ({ DemocracyProposalTag: null }));
vi.mock("../tags/state/treasury", () => ({
  BountyTag: null,
  TreasuryTag: null,
  TipTag: null,
}));
vi.mock("../valueDisplay", () => ({ default: () => null }));
vi.mock("../postList/columns/status", () => ({
  getPostStatusColumn: () => ({}),
}));
vi.mock("../postList/columns/referendumStatus", () => ({
  default: () => ({}),
}));
vi.mock("../postList/columns/title", () => ({
  getProposalPostTitleColumn: () => ({ cellRender: (item) => item.title }),
}));
vi.mock("./columns", () => ({
  getDecisionDepositRefundColumn: () => ({}),
  getSubmissionDepositRefundColumn: () => ({}),
  getDepositColumn: () => ({}),
  getBondBalanceColumn: () => ({}),
  getReasonPostTitleColumn: () => ({ cellRender: (item) => item.title }),
}));
vi.mock("../dataList", () => ({
  default: ({ loading, rows }) => (
    <output>
      {loading
        ? "loading"
        : rows?.map((row, i) => (
            <React.Fragment key={i}>
              {row[0]}
              {row[2]}
            </React.Fragment>
          ))}
    </output>
  ),
}));
vi.mock("../pagination", () => ({
  default: ({ page, total, pageSize, onPageChange }) =>
    total > pageSize && (
      <button disabled={page === 2} onClick={(e) => onPageChange(e, 2)}>
        Page 2
      </button>
    ),
}));

let container, root, requests;
const submission = [{ referendumIndex: 7 }];
const decision = [{ referendumIndex: 9 }];
const first = "gov2/referendums/7";
const second = "gov2/referendums/9";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.createElement("div");
  root = createRoot(container);
  requests = [];
  backendApi.fetch.mockImplementation((url) => {
    const request = Promise.withResolvers();
    requests.push({ url, ...request });
    return request.promise;
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function Referenda({ submissions, decisions }) {
  const items = useReferendaTableItems(submissions, decisions);
  return (
    <DepositTemplate
      items={items}
      activeCount={submissions.length + decisions.length}
    />
  );
}

function render(submissions = submission, decisions = decision) {
  return act(async () =>
    root.render(<Referenda submissions={submissions} decisions={decisions} />),
  );
}

function click(label) {
  const button = [...container.querySelectorAll("[role=button], button")].find(
    (node) => node.textContent.startsWith(label),
  );
  return act(async () => button.click());
}

function visible() {
  return container.getElementsByClassName("!block")[0]?.textContent;
}

function urls() {
  return requests.map(({ url }) => url);
}

function finish(index, title) {
  return act(async () => requests[index].resolve({ result: { title } }));
}

it("reuses pending and completed details across tab switches", async () => {
  await render();
  expect(urls()).toEqual([first]);
  await click("Decision");
  expect(urls()).toEqual([first, second]);
  await click("Submission");
  expect(urls()).toEqual([first, second]);
  await finish(1, "decision");
  expect(visible()).toBe("loading");
  await finish(0, "submission");
  expect(visible()).toBe("submission");
  await click("Decision");
  expect(visible()).toBe("decision");
  expect(urls()).toEqual([first, second]);
});

it("ignores rebound fetchers and defers unvisited sources until selected", async () => {
  await render();
  await finish(0, "submission");
  await render();
  await render(submission, [{ referendumIndex: 0 }]);
  expect(urls()).toEqual([first]);
  await click("Decision");
  expect(urls()).toEqual([first, "gov2/referendums/0"]);
});

it("preserves the selected tab on unrelated renders and refreshes only its changed input", async () => {
  await render();
  await finish(0, "submission");
  await click("Decision");
  await finish(1, "decision");
  await render();
  expect(visible()).toBe("decision");
  await render(submission, [{ referendumIndex: 10 }]);
  expect(visible()).toBe("loading");
  expect(urls()).toEqual([first, second, "gov2/referendums/10"]);
  await finish(2, "updated");
  expect(visible()).toBe("updated");
});

it("falls back when the selected tab disappears and keeps that fallback on return", async () => {
  await render();
  await finish(0, "submission");
  await click("Decision");
  await render(submission, []);
  expect(visible()).toBe("submission");
  await render();
  expect(visible()).toBe("submission");
  expect(urls()).toEqual([first, second]);
});

it("ignores an older response after the same tab receives a new source", async () => {
  await render(submission, []);
  await render(decision, []);
  expect(urls()).toEqual([first, second]);
  await finish(1, "current");
  await finish(0, "stale");
  expect(visible()).toBe("current");
});

it("waits to refresh a changed hidden tab and ignores the obsolete response", async () => {
  await render();
  await click("Decision");
  await finish(1, "decision");
  await render([{ referendumIndex: 8 }], decision);
  await finish(0, "obsolete");
  expect(urls()).toEqual([first, second]);
  expect(visible()).toBe("decision");
  await click("Submission");
  expect(visible()).toBe("loading");
  expect(urls()).toEqual([first, second, "gov2/referendums/8"]);
});

it("retries rejected details on the next visit", async () => {
  await render();
  await act(async () => requests[0].reject(new Error("unavailable")));
  expect(visible()).toContain("Retry");
  await click("Decision");
  await click("Submission");
  expect(urls()).toEqual([first, second, first]);
  await finish(2, "recovered");
  expect(visible()).toBe("recovered");
});

it("lets a single tab retry a failed request", async () => {
  const fetchData = vi
    .fn()
    .mockResolvedValueOnce({ result: null, error: "unavailable" })
    .mockResolvedValueOnce({ result: { items: ["recovered"], total: 1 } });
  const item = {
    name: "Deposits",
    activeCount: 1,
    source: submission,
    api: { fetchData },
    columns: [{ cellRender: (value) => value }],
  };
  await act(async () =>
    root.render(<DepositTemplate items={[item]} activeCount={1} />),
  );
  expect(visible()).toContain("Retry");
  await click("Retry");
  expect(visible()).toBe("recovered");
  expect(fetchData).toHaveBeenCalledTimes(2);
});

it("keeps the page locally without reloading the batch", async () => {
  await render(
    Array.from({ length: 11 }, (_, referendumIndex) => ({ referendumIndex })),
    [],
  );
  await act(async () =>
    requests.forEach((request) => request.resolve({ result: {} })),
  );
  await click("Page 2");
  expect(container.querySelector("button").disabled).toBe(true);
  expect(urls()).toHaveLength(11);
});

it("shows both bounty groups without refetching proposals or loading hidden tips", async () => {
  const proposals = [{ proposalIndex: 1 }];
  const bonds = [{ proposalIndex: 2 }];
  const curators = [{ proposalIndex: 3 }];
  const tips = [{ hash: "0x4" }];
  function Treasury() {
    const items = [
      useDepositTreasuryProposalsTab(proposals),
      useDepositTreasuryBountiesTab(bonds, curators),
      useDepositTreasuryTipsTab(tips),
    ];
    return <DepositTemplate items={items} activeCount={4} />;
  }
  await act(async () => root.render(<Treasury />));
  const proposal = "treasury/proposals/1";
  const bond = "treasury/bounties/2";
  const curator = "treasury/bounties/3";
  await finish(urls().indexOf(proposal), "proposal");
  expect(visible()).toBe("proposal");
  await click("Bounties");
  await finish(urls().indexOf(bond), "bond");
  expect(visible()).toContain("bond");
  await click("Curator Deposits");
  await finish(urls().indexOf(curator), "curator");
  expect(visible()).toContain("curator");
  expect(urls().sort()).toEqual([proposal, bond, curator].sort());
  await click("Tips");
  expect(urls().slice(3)).toEqual(["treasury/tips/0x4"]);
});

it.each([
  ["gov2/referendums", useReferendaTableItems, "referendumIndex"],
  ["fellowship/referenda", useFellowshipTableItems, "referendumIndex"],
  ["democracy/proposals", useDemocracyTableItems, "proposalIndex"],
  ["treasury/proposals", useDepositTreasuryProposalsTab, "proposalIndex"],
])(
  "keeps successful %s rows and retries only the missing detail",
  async (path, useItems, field) => {
    const source = [{ [field]: 7 }, { [field]: 0 }];
    function Table() {
      const items = useItems(source);
      return <DepositTemplate activeCount={2} items={[].concat(items)} />;
    }
    await act(async () => root.render(<Table />));
    await finish(0, "retained");
    await act(async () => requests[1].resolve({ error: { status: 503 } }));
    expect(visible()).toContain("retained");
    expect(visible()).not.toContain("[]");
    expect(visible()).toContain("Details unavailable");
    await click("Retry");
    expect(container.querySelector("button").disabled).toBe(true);
    await act(async () => requests[2].reject(new Error("offline")));
    expect(visible()).toContain("retained");
    await click("Retry");
    await finish(3, "recovered");
    expect(visible()).toBe("retainedrecovered");
    expect(urls()).toEqual([7, 0, 0, 0].map((id) => `${path}/${id}`));
  },
);

it("isolates a pending retry from a replacement source with the same id", async () => {
  await render(submission, []);
  await act(async () => requests[0].resolve({ error: { status: 503 } }));
  expect(visible()).toContain("Retry");
  await click("Retry");
  await render([...submission], []);
  await finish(2, "current");
  await finish(1, "obsolete");
  expect(visible()).toBe("current");
});
