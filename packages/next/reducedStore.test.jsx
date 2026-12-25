// @vitest-environment jsdom
import React from "react";
import { hydrateRoot, createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { Provider, useStore } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { store } from "next-common/store";
import { commonReducers } from "next-common/store/reducers";
import {
  LoginResult,
  setLoginResult,
} from "next-common/store/reducers/userSlice";
import { useLoginPopup } from "next-common/hooks/useLoginPopup";
import { useChain } from "next-common/context/chain";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useMultisigRefresh from "next-common/components/multisigs/useMultisigRefresh";
import fetchMultisigs, {
  fetchMultisigsCount,
} from "next-common/services/multisig";
import { backendApi } from "next-common/services/nextApi";
import useHasActiveJudgementRequest from "next-common/components/people/hooks/useHasActiveJudgementRequest";
import useMyJudgementRequest from "next-common/components/people/hooks/useMyJudgementRequest";
import BaseLayout from "next-common/components/layout/baseLayout";
import RegionsPrompt from "next-common/components/coretime/regions/accountPrompt";
import useRegions from "next-common/components/coretime/regions/useRegions";
import Coretime from "./pages/coretime";
import Cores from "./pages/coretime/cores";
import Pool from "./pages/coretime/pool";
import Regions from "./pages/coretime/regions";
import Sales from "./pages/coretime/sales";
import Sale from "./pages/coretime/sales/[id]";
import People from "./pages/people";

let pathname, user, pageStore, login, refresh, root, container, client;
const getTreasuries = vi.fn();

// Use the real page stores, layouts, notification, login and account hooks.
// Replace RPC, server data, and presentation components containing JSX in .js.

vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("next/router", () => ({ useRouter: () => ({ pathname }) }));
vi.mock("next-common/context/user", () => ({ useUser: () => user }));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  defaultBlockTime: 12000,
  CACHE_KEY: { coretimeRegionsPromptVisible: "regions" },
  ADDRESS_CACHE_KEYS: ["regions"],
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (chain) => ({
    endpoints: [{ url: chain }],
    modules: { coretime: true, people: true },
    // People inherits these flags from Polkadot despite its smaller store.
    multisigApiPrefix: chain !== "polkadot-coretime" && "ahp-gh-api",
    hasIdentityVerification: chain !== "polkadot-coretime",
  }),
}));
vi.mock("next-common/context/chain", async () => {
  const { createContext, useContext, useMemo } = await import("react");
  const { default: settings } = await import(
    "next-common/utils/consts/settings"
  );
  const Chain = createContext("polkadot");
  return {
    default: ({ chain, children }) => (
      <Chain.Provider value={chain}>{children}</Chain.Provider>
    ),
    useChain: () => useContext(Chain),
    useChainSettings() {
      const chain = useContext(Chain);
      return useMemo(() => settings(chain), [chain]);
    },
  };
});
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/services/multisig", () => ({
  default: vi.fn(),
  fetchMultisigsCount: vi.fn(),
}));
vi.mock("next-common/utils", async () => ({
  cn: () => "",
  ...(await import("next-common/utils/isSameAddress")),
}));
vi.mock("next-common/lib", () => ({}));
vi.mock("next-common/context/api", () => ({ default: Wrapper }));
vi.mock("next-common/context/papi", () => ({ PapiProvider: Wrapper }));
vi.mock("next-common/context/relayInfo", () => ({ default: Wrapper }));
vi.mock("next-common/context/coretime/sale", () => ({
  CoretimeActiveSaleProvider: Wrapper,
  CoretimeDetailSaleProvider: Wrapper,
}));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => ({ id: 30 }),
}));
vi.mock("next-common/context/coretime/common", () => ({ default: Wrapper }));
vi.mock("next-common/services/serverSide/getCoretimeCommonProps", () => ({}));
vi.mock("next-common/services/gql/coretime/currentSale", () => ({}));
vi.mock("next-common/services/gql/coretime/detailSale", () => ({}));
vi.mock("next-common/services/gql/coretime/saleSeries", () => ({
  default: async () => ({}),
  emptySaleSeries: {},
}));
vi.mock("next-common/components/people/common/getServerSideProps", () => ({}));
vi.mock("next-common/components/coretime/salePanel", empty);
vi.mock("next-common/components/coretime/salesHistorySection", empty);
vi.mock("next-common/components/coretime/cores", empty);
vi.mock("next-common/components/coretime/pool", empty);
vi.mock("next-common/components/coretime/regions", empty);
vi.mock("next-common/components/coretime/sales/history", empty);
vi.mock("next-common/components/coretime/sales/active", empty);
vi.mock("next-common/components/detail/coretime/sales", empty);
vi.mock("next-common/components/layout/DetailLayout/breadcrumbs", empty);
vi.mock("next-common/components/notFoundDetail", empty);
vi.mock("next-common/components/tabs/list", empty);
vi.mock("next-common/components/styled/layout/divider", empty);
vi.mock("next-common/components/cmdk/cmdkPalette", empty);
vi.mock("next-common/components/cookiesConsent", empty);
vi.mock("next-common/components/SEO", empty);
vi.mock("next-common/components/toast", empty);
vi.mock("next-common/components/layout/footer", empty);
vi.mock("next-common/hooks/apollo", () => ({
  useDoTreasuryEcoLazyQuery: () => [getTreasuries, {}],
}));
vi.mock("next-common/components/init", empty);
vi.mock("next-common/components/scanHeightSubscriber", () => ({
  ScanHeightSubscriber: () => null,
}));
vi.mock("next-common/context/windowSize", () => ({
  useWindowWidthContext: () => 1200,
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/globalNotification/notification", () => ({
  default: Wrapper,
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () => () => "Login popup",
}));
vi.mock("next-common/components/header", () => ({ default: Header }));
vi.mock("next-common/components/nav", () => ({
  default: function Nav() {
    return useHasActiveJudgementRequest() ? "Verifications" : null;
  },
}));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: (load) =>
    function ClientOnly() {
      const [Component, setComponent] = React.useState(null);
      React.useEffect(() => {
        load().then((mod) => setComponent(() => mod.default));
      }, []);
      return Component && <Component />;
    },
}));
vi.mock("next-common/components/people", () => ({
  default: function PeopleOverview() {
    return (
      <BaseLayout>
        <AccountInfo />
      </BaseLayout>
    );
  },
}));
vi.mock("next-common/components/overview/accountInfo", () => ({
  default: AccountInfo,
}));
vi.mock("next-common/components/coretime/myCoretime", empty);
vi.mock("next-common/components/coretime/regions/useRegions", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/scrollPrompt", () => ({
  PromptTypes: { INFO: "info" },
  ScrollPromptItemWrapper: ({ prompt }) => prompt.message,
}));

function empty() {
  return { default: () => null };
}
function Wrapper({ children }) {
  return children;
}
function Header() {
  pageStore = useStore();
  login = useLoginPopup();
  refresh = useMultisigRefresh();
  return <span>{useChain()}</span>;
}
function AccountInfo() {
  const address = useRealAddress();
  const chain = useChain();
  if (!address) return null;
  if (chain === "polkadot-coretime") return <RegionsPrompt />;
  // ScrollPromptContainer mounts three copies of each judgement prompt.
  return (
    <>
      <Judgement />
      <Judgement />
      <Judgement />
    </>
  );
}
function Judgement() {
  const { value, fetch } = useMyJudgementRequest();
  return <button onClick={() => fetch()}>{value?.who}</button>;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  client = new QueryClient();
  container = document.createElement("div");
  user = { address: "Alice" };
  pathname = "/";
  backendApi.fetch.mockResolvedValue({ result: null });
  useRegions.mockReturnValue({
    regions: [{ owner: "Alice", status: "Active" }],
  });
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  client.clear();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
function app(Page) {
  return (
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <Page coretimeSale={{ id: 30 }} />
      </Provider>
    </QueryClientProvider>
  );
}
async function visit(Page) {
  root ??= createRoot(container);
  await act(async () => root.render(app(Page)));
  await act(async () => vi.dynamicImportSettled());
}

it.each([
  ["/coretime", Coretime],
  ["/coretime/cores", Cores],
  ["/coretime/pool", Pool],
  ["/coretime/regions", Regions],
  ["/coretime/sales", Sales],
  ["/coretime/sales/30", Sale],
  ["/people", People],
])(
  "keeps the shared layout on the nested store across SSR, hydration and account changes on %s",
  async (path, Page) => {
    pathname = path;
    const chain = Page === People ? "polkadot-people" : "polkadot-coretime";
    const outer = store.getState();
    // React Redux chooses useLayoutEffect at import time in jsdom.
    const error = console.error;
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((message, ...args) => {
        if (
          !String(message).startsWith(
            "Warning: useLayoutEffect does nothing on the server",
          )
        )
          error(message, ...args);
      });
    try {
      container.innerHTML = renderToString(app(Page));
    } finally {
      spy.mockRestore();
    }
    expect(container.textContent).toEqual(
      Page === People ? "" : expect.stringContaining(chain),
    );
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, app(Page), { onRecoverableError });
    });
    await act(async () => vi.dynamicImportSettled());
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toContain(chain);
    expect(Object.keys(pageStore.getState()).sort()).toEqual(
      Object.keys(commonReducers).sort(),
    );
    expect(pageStore.getState()).not.toHaveProperty("common");
    expect(outer).not.toHaveProperty("common");
    expect(getTreasuries).not.toHaveBeenCalled();
    expect(pageStore.getState().node.currentNode).toBe(chain);
    user = { address: "Alice", proxyAddress: "Bob" };
    await visit(Page);
    refresh();
    user = null;
    await visit(Page);
    expect(fetchMultisigs).not.toHaveBeenCalled();
    expect(fetchMultisigsCount).not.toHaveBeenCalled();
    if (Page !== People) expect(backendApi.fetch).not.toHaveBeenCalled();
    expect(store.getState()).toBe(outer);
  },
);

it.each([
  ["/coretime", Coretime],
  ["/people", People],
  ["/", BaseLayout],
])(
  "waits for the login result of the store that opened the popup on %s",
  async (path, Page) => {
    user = null;
    pathname = path;
    await visit(Page);
    vi.useFakeTimers();
    act(() => login.openLoginPopup());
    expect(container.textContent).toContain("Login popup");
    const closed = vi.fn();
    const pending = login.waitForClose().then(closed);
    await vi.advanceTimersByTimeAsync(150);
    expect(closed).not.toHaveBeenCalled();
    act(() => {
      pageStore.dispatch(setLoginResult(LoginResult.Connected));
      login.closeLoginPopup();
    });
    await vi.advanceTimersByTimeAsync(150);
    await pending;
    expect(closed).toHaveBeenCalledWith(LoginResult.Connected);
  },
);

it("closes the pending login when leaving the nested store", async () => {
  pathname = "/coretime";
  user = null;
  await visit(Coretime);
  const local = pageStore;
  act(() => login.openLoginPopup());
  pathname = "/people";
  await visit(People);
  expect(local.getState().user.loginOpen).toBe(false);
});

it("starts one native price query when returning to the main chain layout", async () => {
  await visit(Coretime);
  expect(getTreasuries).not.toHaveBeenCalled();
  await visit(BaseLayout);
  await visit(BaseLayout);
  expect(getTreasuries).toHaveBeenCalledOnce();
});

it("keeps full-store notifications working and hides the old account during a new read", async () => {
  const result = {
    result: {
      data: {
        multisigs: {
          total: 1,
          multisigs: [{ state: { name: "Approving" }, approvals: [] }],
        },
      },
    },
  };
  fetchMultisigs.mockResolvedValue(result);
  fetchMultisigsCount.mockResolvedValue(result);
  await visit(BaseLayout);
  expect(container.textContent).toContain("1 active multisig");
  user = { address: "Alice", proxyAddress: "Bob" };
  const next = Promise.withResolvers();
  fetchMultisigs.mockReturnValueOnce(next.promise);
  await visit(BaseLayout);
  expect(container.textContent).not.toContain("active multisig");
  expect(fetchMultisigs.mock.calls.map(([, address]) => address)).toEqual([
    "Alice",
    "Bob",
  ]);
  expect(fetchMultisigsCount).toHaveBeenCalledTimes(2);
  user = null;
  await visit(BaseLayout);
  await act(async () => next.resolve(result));
  expect(store.getState().multisig.owner).toBeNull();
});

it("shares a People judgement read between navigation and the scrolling account prompts", async () => {
  pathname = "/people";
  vi.useFakeTimers();
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);
  await visit(People);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(backendApi.fetch.mock.calls[0][0]).toBe(
    "people/identities/Alice/active-request",
  );
  await act(async () => {
    pending.resolve({ result: { who: "Alice" } });
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(container.textContent).toContain("Alice");
  expect(container.textContent).toContain("Verifications");

  // The verification page refreshes the same data after a successful action.
  backendApi.fetch.mockResolvedValue({ result: null });
  await act(async () => {
    container.querySelector("button").click();
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(container.textContent).not.toContain("Alice");
  expect(container.textContent).not.toContain("Verifications");
});

it("ignores late judgement responses after switching the active People account", async () => {
  pathname = "/people";
  const pending = Promise.withResolvers();
  backendApi.fetch.mockImplementation((path) =>
    path.includes("Alice")
      ? pending.promise
      : Promise.resolve({ result: null }),
  );
  await visit(People);
  user = { address: "Alice", proxyAddress: "Bob" };
  await visit(People);
  await act(async () => pending.resolve({ result: { who: "Alice" } }));
  expect(container.textContent).not.toContain("Alice");
  expect(container.textContent).not.toContain("Verifications");
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
});

it("counts regions for the active account after switching to a proxy", async () => {
  pathname = "/coretime";
  await visit(Coretime);
  expect(container.textContent).toContain("1 region");
  user = { address: "Alice", proxyAddress: "Bob" };
  await visit(Coretime);
  expect(container.textContent).not.toContain("1 region");
});

it("skips the region subscription for a dismissed prompt and rechecks on account switch", async () => {
  pathname = "/coretime";
  document.cookie = "Alice-regions=false";
  try {
    await visit(Coretime);
    expect(useRegions).not.toHaveBeenCalled();
    user = { address: "Bob" };
    useRegions.mockReturnValue({
      regions: [{ owner: "Bob", status: "Active" }],
    });
    await visit(Coretime);
    expect(container.textContent).toContain("1 region");
  } finally {
    document.cookie = "Alice-regions=; Max-Age=0";
  }
});
