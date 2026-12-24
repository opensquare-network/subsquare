// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider, useStore } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createStore } from "next-common/store";
import { commonReducers } from "next-common/store/reducers";
import { setCurrentNode } from "next-common/store/reducers/nodeSlice";
import { PapiProvider, useContextPapi } from "next-common/context/papi";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";
import { hasPreimagesGraphQL } from "next-common/utils/env/preimage";
import { useLastSpendPeriodWithPapi } from "next-common/components/summary/treasurySummary/useSpendPeriodSummaryWithPapi";
import useSubDemocracyDelegatingWithPapi from "next-common/utils/hooks/referenda/useSubDemocracyDelegatingWithPapi";
import Proposals from "./pages/treasury/proposals";
import Preimages from "./pages/preimages";
import Delegation from "./pages/delegation";
import Mine from "./pages/delegation/mine";
import Coretime from "./pages/coretime";
import Cores from "./pages/coretime/cores";
import Pool from "./pages/coretime/pool";
import Regions from "./pages/coretime/regions";

let root, container, store, pageStore;
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  defaultBlockTime: 6000,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (chain) => ({
    modules: { coretime: true },
    endpoints: [{ url: chain }],
  }),
}));
vi.mock("next-common/store/reducers", async () => {
  const { default: node } = await import(
    "next-common/store/reducers/nodeSlice"
  );
  const commonReducers = { node, chain: (state = {}) => state };
  return { default: commonReducers, commonReducers };
});
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn((endpoint) => ({
    client: { endpoint, destroy: vi.fn() },
    api: {
      query: {
        Treasury: { LastSpendPeriod: { getValue: vi.fn(async () => 42) } },
        Democracy: {
          VotingOf: {
            watchValue: vi.fn(() => ({
              subscribe({ next }) {
                next({
                  value: { type: "Delegating", value: { target: endpoint } },
                });
                return { unsubscribe: vi.fn() };
              },
            })),
          },
        },
      },
    },
  })),
  getPapiPallets: vi.fn(async () => [
    { name: "Treasury", storage: { items: [{ name: "LastSpendPeriod" }] } },
  ]),
}));
vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/services/serverSide", () => ({
  getServerSidePropsWithTracks: vi.fn(),
}));
vi.mock("next-common/services/list", () => ({}));
vi.mock("next-common/context/chain", () => ({
  default: Wrapper,
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ summary, children }) => (
    <>
      {summary}
      {children}
    </>
  ),
}));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({}));
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeProposalListItem",
  () => ({}),
);
vi.mock("next-common/components/postList/treasuryProposalsPostList", () => ({
  default: () => null,
  NewTreasuryProposalButton: () => null,
}));
vi.mock("next-common/components/summary/treasuryProposalsSummary", () => ({
  default: function Summary() {
    const { api } = useContextPapi();
    return useLastSpendPeriodWithPapi(api);
  },
}));
vi.mock("next-common/utils/env/preimage", () => ({
  hasPreimagesGraphQL: vi.fn(),
}));
vi.mock("next-common/components/preImages/footer", () => ({
  default: () => null,
}));
vi.mock("next-common/components/preImages/preImagesFromServer", () => ({
  default: () => <Probe label="server/" />,
}));
vi.mock("next-common/components/preImages/preImagesList", () => ({
  default: () => <Probe label="chain/" />,
}));
vi.mock("next-common/components/delegation/layout", () => ({
  default: Wrapper,
}));
vi.mock("next-common/context/proxy", () => ({
  GeneralProxiesProvider: Wrapper,
}));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({ default: () => Probe }));
vi.mock("next-common/components/delegation/my-delegation", () => ({
  default: function MyDelegation() {
    const { delegating } = useSubDemocracyDelegatingWithPapi("account");
    return delegating?.target;
  },
}));

vi.mock("next-common/context/api", () => ({ default: Wrapper }));
vi.mock("next-common/context/relayInfo", () => ({ default: Wrapper }));
vi.mock("next-common/context/coretime/sale", () => ({
  CoretimeActiveSaleProvider: Wrapper,
}));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => ({ id: 30 }),
}));
vi.mock("next-common/context/coretime/common", () => ({ default: Wrapper }));
vi.mock("next-common/services/serverSide/getCoretimeCommonProps", () => ({}));
vi.mock("next-common/services/gql/coretime/currentSale", () => ({}));
vi.mock("next-common/services/gql/coretime/saleSeries", () => ({
  default: async () => ({}),
  emptySaleSeries: {},
}));
vi.mock("next-common/components/coretime/salePanel", () => ({
  default: () => null,
}));
vi.mock("next-common/components/coretime/salesHistorySection", () => ({
  default: () => null,
}));
vi.mock("next-common/components/coretime/cores", () => ({ default: Probe }));
vi.mock("next-common/components/coretime/pool", () => ({ default: Probe }));
vi.mock("next-common/components/coretime/regions", () => ({ default: Probe }));

function Wrapper({ children }) {
  return children;
}

function Probe({ label }) {
  pageStore = useStore();
  const { client, blockHash } = useContextPapi();
  expect(blockHash).toBeNull();
  return (
    <span>
      {label}
      {client?.endpoint}
    </span>
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  store = createStore({ reducer: commonReducers });
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function visit(Page) {
  await act(async () =>
    root.render(
      <Provider store={store}>
        <PapiProvider>
          <Page proposals={{ items: [] }} />
        </PapiProvider>
      </Provider>,
    ),
  );
}

async function select(target, url) {
  await act(async () => {
    target.dispatch(setCurrentNode({ url, saveLocalStorage: false }));
  });
}

it("shares the selected client and pallets across proposals, preimages and delegation", async () => {
  await select(store, "selected");
  await visit(Proposals);
  expect(container.textContent).toBe("42");
  const first = getPapi.mock.results[0].value;
  expect(
    first.api.query.Treasury.LastSpendPeriod.getValue,
  ).toHaveBeenCalledOnce();
  hasPreimagesGraphQL.mockReturnValue(true);
  await visit(Preimages);
  expect(container.textContent).toBe("server/selected");
  hasPreimagesGraphQL.mockReturnValue(false);
  await visit(Preimages);
  expect(container.textContent).toBe("chain/selected");
  await visit(Delegation);
  expect(container.textContent).toBe("selected");
  await visit(Mine);
  expect(container.textContent).toBe("selected");
  expect(
    first.api.query.Democracy.VotingOf.watchValue,
  ).toHaveBeenCalledExactlyOnceWith("account", { at: "best" });
  expect(getPapi).toHaveBeenCalledOnce();
  expect(getPapiPallets).toHaveBeenCalledOnce();
  expect(first.client.destroy).not.toHaveBeenCalled();

  await select(store, "next");
  expect(first.client.destroy).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("next");
  await visit(Proposals);
  expect(container.textContent).toBe("42");
  expect(getPapi).toHaveBeenCalledTimes(2);
  expect(getPapiPallets).toHaveBeenCalledTimes(2);
  await act(async () => root.render(null));
  expect(getPapi.mock.results[1].value.client.destroy).toHaveBeenCalledOnce();
});

it.each([
  ["/coretime", Coretime],
  ["/coretime/cores", Cores],
  ["/coretime/pool", Pool],
  ["/coretime/regions", Regions],
])("keeps %s on its own Coretime node", async (_path, Page) => {
  await visit(Page);
  expect(container.textContent).toContain("polkadot-coretime");
  const clients = getPapi.mock.results.map(({ value }) => value.client);
  const global = clients.find((client) => client.endpoint === "polkadot");
  const local = clients.find(
    (client) => client.endpoint === "polkadot-coretime",
  );
  await select(pageStore, "other-coretime");
  expect(container.textContent).toContain("other-coretime");
  expect(local.destroy).toHaveBeenCalledOnce();
  expect(getPapiPallets).toHaveBeenCalledTimes(3);
  await visit(Mine);
  expect(container.textContent).toBe("polkadot");
  expect(getPapi.mock.results[2].value.client.destroy).toHaveBeenCalledOnce();
  expect(global.destroy).not.toHaveBeenCalled();
  expect(getPapi).toHaveBeenCalledTimes(3);
});
