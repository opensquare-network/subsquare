// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProfileTransfers from "./index";

let root, container, hubDomain;
vi.mock("next-common/context/api", () => ({ useContextApi: () => null }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({
    symbol: "DOT",
    assethubMigration: {
      statescanAssethubApiDomain: hubDomain,
      statescanAssethubDomain: "asset-hub",
    },
  }),
}));
vi.mock("next-common/context/user", () => ({ useUser: () => null }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => "alice",
}));
vi.mock("next-common/utils/statescan", () => ({
  getStatescanApiDomain: (chain) => chain,
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
vi.mock(
  "next-common/components/assethubMigrationAssets/transferHistory/index",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/assethubMigrationAssets/foreignAssets/transfers",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/loading", () => ({ default: () => "pending" }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs, activeTabValue }) =>
    tabs.map((tab) => (
      <section key={tab.value} id={tab.value}>
        <header>{tab.label({ active: tab.value === activeTabValue })}</header>
        {(!tab.lazy || tab.value === activeTabValue) && tab.content}
      </section>
    )),
}));
vi.mock("./list", () => ({
  default: ({
    isLoading,
    items,
    noDataText = "No transfers",
    statescanDomain,
  }) => (
    <article data-domain={statescanDomain}>
      {isLoading ? "loading" : items?.[0]?.id ?? noDataText}
    </article>
  ),
}));
vi.mock("next-common/components/pagination", () => ({
  default: ({ page, total, pageSize, onPageChange }) => (
    <nav>
      {page}/{Math.ceil(total / pageSize) || 1}
      <button onClick={(event) => onPageChange(event, page + 1)}>Next</button>
    </nav>
  ),
}));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  hubDomain = "hub";
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const failure = { ok: false, statusText: "Service Unavailable" };
function success(total, id) {
  return {
    ok: true,
    json: async () => ({ items: id ? [{ id }] : [], total, pageSize: 25 }),
  };
}

const show = () => act(async () => root.render(<ProfileTransfers />));
const text = (selector) => container.querySelector(selector).textContent;

it("keeps the native count and pager through a failed page and retries only that page", async () => {
  const second = Promise.withResolvers();
  const fetchMock = vi.fn(async (url) => {
    if (url.includes("polkadot-api")) return success(10, "relay");
    return url.includes("page=0") ? success(63, "first") : second.promise;
  });
  vi.stubGlobal("fetch", fetchMock);
  await show();
  expect(text("#relay header")).toBe("DOT on Relay10");
  expect(text("#assethub article")).toBe("first");
  expect(container.querySelector("#assethub article").dataset.domain).toBe(
    "asset-hub",
  );

  await act(async () =>
    container.querySelector("#assethub nav button").click(),
  );
  expect(text("#assethub header")).toBe("DOT63");
  expect(text("#assethub nav")).toContain("2/3");
  expect(text("#assethub article")).toBe("loading");
  await act(async () => second.resolve(failure));
  expect(text("#assethub article")).toContain("Failed to load transfers");
  expect(text("#assethub header")).toBe("DOT63");
  expect(text("#assethub nav")).toContain("2/3");

  fetchMock.mockResolvedValueOnce(success(62, "second"));
  expect(text("#assethub article button")).toBe("Retry");
  await act(async () =>
    container.querySelector("#assethub article button").click(),
  );
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(fetchMock.mock.lastCall[0]).toBe(
    "https://hub-api.statescan.io/accounts/alice/transfers?page=1&page_size=25",
  );
  expect(text("#assethub article")).toBe("second");
  expect(text("#assethub header")).toBe("DOT62");
  expect(text("#assethub nav")).toContain("2/3");
});

it.each([
  ["assethub", "DOT"],
  ["relay", "DOT on Relay"],
])(
  "shows an unknown %s count on first failure and zero only after retry succeeds",
  async (tab, label) => {
    const fetchMock = vi.fn().mockResolvedValue(failure);
    vi.stubGlobal("fetch", fetchMock);
    await show();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(text(`#${tab} header`)).toBe(`${label}-`);
    expect(text(`#${tab} article`)).toContain("Failed to load transfers");
    fetchMock.mockResolvedValueOnce(success(0));
    await act(async () =>
      container.querySelector(`#${tab} article button`).click(),
    );
    expect(text(`#${tab} header`)).toBe(`${label}0`);
    expect(text(`#${tab} article`)).toBe("No transfers");
  },
);

it("clears only the changed domain's count while loading and on failure", async () => {
  const next = Promise.withResolvers();
  const fetchMock = vi.fn().mockResolvedValue(success(63, "first"));
  vi.stubGlobal("fetch", fetchMock);
  await show();
  hubDomain = "another-hub";
  fetchMock.mockReturnValueOnce(next.promise);
  await show();
  expect(text("#assethub header")).toBe("DOTpending");
  expect(text("#assethub article")).toBe("loading");
  await act(async () => next.resolve(failure));
  expect(text("#assethub header")).toBe("DOT-");
  expect(text("#relay header")).toBe("DOT on Relay63");
});
