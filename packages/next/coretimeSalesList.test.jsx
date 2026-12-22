// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider, { usePageProps } from "next-common/context/page";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useCoretimeSaleEnd from "next-common/context/coretime/hooks/useCoretimeSaleEnd";
import { coretimeClient } from "next-common/hooks/apollo";
import Sales, { getServerSideProps } from "./pages/coretime/sales";

vi.mock("next-common/lib/commonProps/fetchCommonData", () => ({
  default: async () => ({}),
}));
vi.mock("next-common/services/serverSide/getCoretimeCommonProps", () => ({
  default: async () => ({ props: { status: { coreCount: 40 } } }),
}));
vi.mock("next-common/utils/constants", async () => ({
  ...(await import("next-common/lib/commonProps/testCookies")),
  CHAIN: "polkadot",
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { coretime: true } }),
}));
vi.mock("next-common/utils/generateLayoutRawTitle", () => ({
  default: String,
}));
vi.mock("next-common/store", () => ({ createStore: vi.fn() }));
vi.mock("next-common/store/reducers", () => ({ commonReducers: {} }));
vi.mock("react-redux", () => ({ Provider: Wrapper }));
vi.mock("next-common/context/chain", () => ({
  default: Wrapper,
  useChain: () => "polkadot-coretime",
  useChainSettings: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/context/api", () => ({ default: Wrapper }));
vi.mock("next-common/context/relayInfo", () => ({ default: Wrapper }));
vi.mock("next-common/hooks/relayScanHeight", () => ({
  useRelayChainLatestHeight: () => 100,
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({
  default: (_, name) => (name === "saleInfo" ? { result: broker } : {}),
}));
vi.mock("next-common/hooks/apollo", () => ({
  coretimeClient: { query: vi.fn() },
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: Wrapper,
}));
vi.mock("next-common/components/styled/containers/neutralPanel", () => ({
  NeutralPanel: "section",
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: "h2",
}));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: "hr",
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/coretime/sales/history/table", () => ({
  default: () => <table />,
}));
vi.mock("next-common/components/coretime/salePanel/summary", () => ({
  default: Summary,
}));

function Wrapper({ children }) {
  return children;
}

function Summary() {
  const sale = useCoretimeSale();
  const { coretimeSale, status } = usePageProps();
  const { indexer } = useCoretimeSaleEnd();
  return (
    <output>
      {sale.info.coresSold}/{coretimeSale.relayIndexer.blockHeight}/
      {indexer.blockHeight}/{status.coreCount}
    </output>
  );
}

let broker, root;
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  broker = null;
  coretimeClient.query.mockReset();
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function load() {
  const result = await getServerSideProps({
    query: {},
    params: {},
    resolvedUrl: "/coretime/sales",
    req: { headers: {} },
    res: {},
  });
  return (
    <PageProvider pageProperties={result.props.pageProperties}>
      <Sales />
    </PageProvider>
  );
}

it("renders history and an empty active section on a successful null SSR read", async () => {
  coretimeClient.query.mockResolvedValue({
    data: { coretimeCurrentSale: null },
  });
  const html = renderToString(await load());
  expect(html).toContain("No active sale");
  expect(html).toContain("History");
  expect(html).not.toMatch(/View Detail|Coretime Sale #/);
});

it("propagates GraphQL errors even when the current sale field is null", async () => {
  const error = new Error("resolver failed");
  coretimeClient.query.mockImplementation(async ({ errorPolicy }) => {
    if (errorPolicy === "none") throw error;
    return { data: { coretimeCurrentSale: null }, errors: [error] };
  });
  await expect(load()).rejects.toBe(error);
});

it("recovers from empty through sale zero and rolls forward without replacing history", async () => {
  coretimeClient.query.mockResolvedValue({
    data: { coretimeCurrentSale: null },
  });
  const view = await load();
  const container = document.createElement("div");
  root = createRoot(container);
  act(() => root.render(view));
  const history = container.querySelector("table");
  expect(history).toBeTruthy();
  for (const id of [0, 1]) {
    const info = { regionBegin: 10 + id, coresSold: 1 };
    broker = { toJSON: () => ({ ...info, coresSold: 7 + id }) };
    const sale = {
      id,
      info,
      relayIndexer: { blockHeight: 20 + id },
      configuration: { advanceNotice: 10 + 2 * id },
    };
    coretimeClient.query.mockResolvedValue({
      data: { coretimeCurrentSale: sale },
    });
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(container.textContent).not.toContain("No active sale");
    expect(container.querySelector("h3").textContent).toBe(
      `Coretime Sale #${id}`,
    );
    expect(container.querySelector("a").getAttribute("href")).toBe(
      `/coretime/sales/${id}`,
    );
    expect(container.querySelector("output").textContent).toBe(
      `${7 + id}/${20 + id}/${870 + 78 * id}/40`,
    );
    expect(container.querySelector("table")).toBe(history);
  }
});
