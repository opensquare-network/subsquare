// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProfileTreasuryTabs from "./tabs";

const { backendApi, pageProps } = vi.hoisted(() => ({
  backendApi: { fetch: vi.fn() },
  pageProps: {
    id: "address-a",
    beneficiariesSummary: {
      spends: {},
      proposals: {},
      tips: {},
      bounties: {},
      childBounties: {},
    },
  },
}));

vi.mock("next-common/context/page", () => ({
  usePageProps: () => pageProps,
}));

vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => pageProps.id,
}));

vi.mock("next-common/services/nextApi", () => ({
  backendApi,
}));

vi.mock("next-common/components/dataList", () => ({
  default: () => null,
}));

vi.mock("next-common/components/pagination", () => ({
  default: ({ onPageChange }) => (
    <button
      data-testid="next-page"
      onClick={(event) => onPageChange(event, 2)}
    />
  ),
}));

vi.mock("next-common/components/postList/columns/title", () => ({
  getProposalPostTitleColumn: () => ({}),
}));

vi.mock("next-common/components/postList/columns/status", () => ({
  getStatusColumn: () => ({}),
}));

vi.mock("./column", () => ({
  getRequestColumn: () => ({}),
  getSpendRequestColumn: () => ({}),
}));

vi.mock("next-common/components/tags/state/treasury", () => ({
  TreasuryTag: () => null,
  SpendTag: () => null,
  TipTag: () => null,
  BountyTag: () => null,
  ChildBountyTag: () => null,
}));

vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeProposalListItem",
  () => ({
    default: vi.fn(),
  }),
);
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeTreasurySpendListItem",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/utils/viewfuncs/treasury/normalizeBountyListItem", () => ({
  default: vi.fn(),
}));
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeChildBountyListItem",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/utils/viewfuncs/treasury/normalizeTipListItem", () => ({
  default: vi.fn(),
}));

vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils", () => ({
  cn: (...classes) => classes.filter(Boolean).join(" "),
}));

vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs, activeTabValue, onTabClick }) => (
    <div>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          data-testid={`treasury-tab-${tab.value}`}
          data-active={activeTabValue === tab.value}
          onClick={() => onTabClick(tab)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("next-common/components/styled/layout/divider", () => ({
  default: () => null,
}));

let container;
let root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  pageProps.id = "address-a";
  backendApi.fetch.mockReset();
  backendApi.fetch.mockResolvedValue({ result: { items: [], total: 0 } });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

async function render() {
  await act(async () => root.render(<ProfileTreasuryTabs />));
}

function requestSummary() {
  return backendApi.fetch.mock.calls.map(([path, params]) => ({
    path,
    params,
  }));
}

it("loads only the active treasury table and keeps visited tables mounted", async () => {
  await render();

  expect(requestSummary()).toEqual([
    {
      path: "beneficiaries/address-a/treasury-spends",
      params: { page: 1, pageSize: 10, simple: true },
    },
  ]);

  await act(async () => {
    container.querySelector("[data-testid=treasury-tab-proposals]").click();
  });

  expect(requestSummary()).toHaveLength(2);
  expect(requestSummary()[1]).toEqual({
    path: "beneficiaries/address-a/treasury-proposals",
    params: { page: 1, pageSize: 10, simple: true },
  });

  await act(async () => {
    container.querySelector("[data-testid=treasury-tab-spends]").click();
  });

  expect(requestSummary()).toHaveLength(2);
});

it("keeps pagination for the active address and resets hidden tables on address change", async () => {
  await render();

  await act(async () => {
    container.querySelector("[data-testid=next-page]").click();
  });

  expect(requestSummary().at(-1)).toEqual({
    path: "beneficiaries/address-a/treasury-spends",
    params: { page: 2, pageSize: 10, simple: true },
  });

  await act(async () =>
    container.querySelector("[data-testid=treasury-tab-proposals]").click(),
  );
  await act(async () =>
    container.querySelector("[data-testid=treasury-tab-spends]").click(),
  );
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  pageProps.id = "address-b";
  await render();

  expect(requestSummary().at(-1)).toEqual({
    path: "beneficiaries/address-b/treasury-spends",
    params: { page: 1, pageSize: 10, simple: true },
  });
  expect(
    requestSummary().filter(({ path }) => path.includes("address-b")),
  ).toHaveLength(1);
});
