// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DepositTemplate from "./depositTemplate";
import { useReferendaTableItems } from "./referenda";
import { backendApi } from "next-common/services/nextApi";

vi.mock("next-common/services/serverSide/recentProposals", () => ({
  recentProposalFetchParams: { pageSize: 10 },
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn(async (url) => ({ result: { title: url } })) },
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils", () => ({
  cn: (...parts) => parts.filter(Boolean).join(" "),
  toPrecision: String,
}));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/hooks/useIsNarrowView", () => ({ default: () => false }));
vi.mock("next-common/utils/hooks/useScreenSize", () => ({
  useScreenSize: () => "desktop",
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 0, symbol: "DOT" }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/components/styled/containers/accordionCard", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "section",
}));
vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs, onTabClick }) =>
    tabs.map((tab) => (
      <button key={tab.value} onClick={() => onTabClick(tab)}>
        {tab.value}
      </button>
    )),
}));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: "hr",
}));
vi.mock("next-common/components/loading", () => ({ default: () => null }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/link", () => ({
  default: ({ children }) => <a>{children}</a>,
}));
vi.mock("next-common/components/pagination", () => ({
  default: ({ pageSize, total, onPageChange }) => (
    <nav>
      {Array.from({ length: Math.ceil(total / pageSize) }, (_, i) => (
        <button key={i} onClick={(event) => onPageChange(event, i + 1)}>
          {i + 1}
        </button>
      ))}
    </nav>
  ),
}));
vi.mock("../noData", () => ({ default: () => null }));
vi.mock("../Descriptions", () => ({ default: () => null }));
vi.mock("../postList/postTitle", () => ({
  default: ({ data }) => <b>{data.title}</b>,
}));
vi.mock("../postList/columns/referendumStatus", () => ({
  default: () => ({ name: "Status" }),
}));
vi.mock("../valueDisplay", () => ({ default: () => null }));
vi.mock("next-common/utils/gov2/list/normalizeReferendaListItem", () => ({
  default: (item) => item,
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default:
    () =>
    ({ pallet, referendumIndex }) => (
      <output>
        {pallet}:{referendumIndex}
      </output>
    ),
}));
vi.mock("@osn/icons/subsquare", () => ({
  SystemClose: () => null,
  SystemLoading: () => null,
}));

const ids = [83, 17, 90, 62, 104, 39, 8, 702, 41, 56, 0];
const deposits = ids.map((referendumIndex) => ({
  referendumIndex,
  deposit: "1",
}));
const live = new Map();
const api = {
  query: {
    referenda: {
      async referendumInfoFor(id, callback) {
        live.set(id, callback);
        return () => live.delete(id);
      },
    },
  },
};
let container, root;
function Table({ submission, decision }) {
  const items = useReferendaTableItems(submission, decision);
  return (
    <DepositTemplate
      activeCount={submission.length + decision.length}
      items={items}
    />
  );
}
const render = (submission, decision = []) =>
  act(async () =>
    root.render(<Table submission={submission} decision={decision} />),
  );
const panel = () => container.getElementsByClassName("!block")[0];
const rows = () => [...panel().querySelectorAll("[role=listitem]")];
const click = (element) => act(async () => element.click());
const page = (n) =>
  click(
    [...panel().querySelectorAll("nav button")].find(
      (span) => span.textContent === String(n),
    ),
  );

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  live.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it.each(["Submission", "Decision"])(
  "paginates %s details without carrying over a refund popup",
  async (kind) => {
    await (kind === "Submission" ? render(deposits) : render([], deposits));
    for (const [i, expected] of [
      ids.slice(0, 10),
      [0],
      ids.slice(0, 10),
    ].entries()) {
      if (i) await page(i === 1 ? 2 : 1);
      expect(rows().map((row) => row.querySelector("b").textContent)).toEqual(
        expected.map((id) => `gov2/referendums/${id}`),
      );
      expect([...live.keys()]).toEqual(expected);
      expect(panel().querySelector("output")).toBeNull();
      const button = rows()[0].querySelector("button");
      expect(button.disabled).toBe(true);
      act(() =>
        live.get(expected[0])({
          isSome: true,
          unwrap: () => ({
            toJSON: () => ({ approved: [1, { amount: 1 }, { amount: 1 }] }),
          }),
        }),
      );
      await click(button);
      expect(panel().querySelector("output").textContent).toBe(
        `referenda:${expected[0]}`,
      );
      expect(backendApi.fetch).toHaveBeenCalledTimes(11);
    }
  },
);

it("keeps separate tab pages and clamps the page when the list shrinks", async () => {
  const decision = [{ referendumIndex: 99, deposit: "1" }];
  await render(deposits, decision);
  await page(2);
  const [first, second] = container.querySelectorAll("button");
  await click(second);
  expect(rows()[0].textContent).toContain("referendums/99");
  await click(first);
  expect(rows()[0].textContent).toContain("referendums/0");
  await render(deposits.slice(0, 2), decision);
  expect(rows()).toHaveLength(2);
  await render(deposits, decision);
  expect(rows()).toHaveLength(10);
});

it.each(["Submission", "Decision"])(
  "keeps %s refund eligibility and pagination while retrying #0",
  async (kind) => {
    const fetchDetail = backendApi.fetch.getMockImplementation();
    backendApi.fetch.mockImplementation(async (url) =>
      url.endsWith("/0") ? { error: { status: 503 } } : fetchDetail(url),
    );
    try {
      await (kind === "Submission" ? render(deposits) : render([], deposits));
      await page(2);
      const row = rows()[0];
      expect(row.textContent).toContain("Details unavailable");
      const [retry, refund] = row.querySelectorAll("button");
      expect(refund.disabled).toBe(true);
      act(() =>
        live.get(0)({
          isSome: true,
          unwrap: () => ({
            toJSON: () => ({ approved: [1, { amount: 1 }, { amount: 1 }] }),
          }),
        }),
      );
      expect(refund.disabled).toBe(false);
      backendApi.fetch.mockImplementation(fetchDetail);
      await click(retry);
      expect(row.textContent).toContain("gov2/referendums/0");
      expect(refund.disabled).toBe(false);
      await page(1);
      await page(2);
      expect(rows()[0].textContent).toContain("gov2/referendums/0");
      expect(backendApi.fetch).toHaveBeenCalledTimes(12);
    } finally {
      backendApi.fetch.mockImplementation(fetchDetail);
    }
  },
);
