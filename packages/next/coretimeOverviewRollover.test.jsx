// @vitest-environment jsdom
import React, { useEffect } from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider, { usePageProps } from "next-common/context/page";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useCoretimeSaleEnd from "next-common/context/coretime/hooks/useCoretimeSaleEnd";
import { coretimeClient, useCoretimeQuery } from "next-common/hooks/apollo";
import {
  useCoretimeStatisticsRenewalsDataset,
  useCoretimeStatisticsSalesDataset,
} from "next-common/components/coretime/salePanel/chart/statistics/hooks";
import Overview from "./pages/coretime";

vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/services/serverSide/getCoretimeCommonProps", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  defaultPageSize: 10,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { coretime: true } }),
}));
vi.mock("next-common/utils/generateLayoutRawTitle", () => ({
  default: String,
}));
vi.mock("next-common/utils", () => ({ cn: () => "", toPrecision: Number }));
vi.mock("next-common/hooks/coretime/useCoretimeCustomizedSaleInfo", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/store", () => ({ createStore: vi.fn() }));
vi.mock("next-common/store/reducers", () => ({ commonReducers: {} }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("react-redux", () => ({ Provider: Outer, useSelector: () => 6000 }));
vi.mock("next-common/context/chain", () => ({
  default: Outer,
  useChain: () => "polkadot-coretime",
  useChainSettings: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/context/api", () => ({ default: Outer }));
vi.mock("next-common/context/relayInfo", () => ({ default: Outer }));
vi.mock("next-common/context/papi", () => ({ PapiProvider: Outer }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/relayScanHeight", () => ({
  useRelayChainLatestHeight: () => 100,
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({
  default: (_, name) => (name === "saleInfo" ? { result: broker } : {}),
}));
vi.mock("next-common/hooks/apollo", () => ({
  coretimeClient: { query: vi.fn() },
  useCoretimeQuery: vi.fn(() => ({})),
}));
vi.mock("next-common/components/layout/ListLayout", () => ({ default: Outer }));
vi.mock("next-common/utils/chain", () => ({ isKusamaChain: () => false }));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: "hr",
}));
vi.mock("next-common/components/coretime/purchase", () => ({ default: Outer }));
vi.mock("next-common/components/coretime/salePanel/summary", () => ({
  default: Summary,
}));
vi.mock("next-common/components/coretime/salePanel/chart", () => ({
  default: Chart,
}));
vi.mock("next-common/components/styled/containers/neutralPanel", () => ({
  NeutralPanel: "section",
}));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs }) =>
    tabs.map((tab) => <div key={tab.value}>{tab.content}</div>),
}));
vi.mock("next-common/components/timeline", () => ({
  default: ({ data }) => <time>{data[0]?.indexer.blockHeight}</time>,
}));
vi.mock("next-common/components/dataList", () => ({ MapDataList: () => null }));
vi.mock("next-common/components/duration", () => ({ default: vi.fn() }));
vi.mock("next-common/components/links/explorerLink", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/components/valueDisplay", () => ({ default: vi.fn() }));
vi.mock("next-common/components/pagination", () => ({
  default: ({ page, onPageChange }) => (
    <button onClick={(event) => onPageChange(event, 2)}>{page}</button>
  ),
}));

const mounted = vi.fn();
function Outer({ children }) {
  useEffect(() => {
    mounted();
  }, []);
  return children;
}

function Summary() {
  const sale = useCoretimeSale();
  const { coretimeSale } = usePageProps();
  const { indexer } = useCoretimeSaleEnd();
  return (
    <output>
      {sale.id}/{coretimeSale.id}/{coretimeSale.relayIndexer.blockHeight}/
      {indexer.blockHeight}
    </output>
  );
}

function Chart() {
  const options = { initBlockHeightIndex: 0 };
  const [renewal] = useCoretimeStatisticsRenewalsDataset(options);
  const [purchase] = useCoretimeStatisticsSalesDataset(options);
  return (
    <aside>
      {renewal?.y}/{purchase?.y}
    </aside>
  );
}

function sale(id) {
  return {
    id,
    info: { regionBegin: id + 10 },
    configuration: { advanceNotice: 2 * id },
    relayIndexer: { blockHeight: id * 201 },
    renewalCount: 2,
    purchaseCount: 3,
  };
}

function series(id) {
  const indexer = { blockHeight: id * 10, blockTime: 1000 };
  const chart = (price) => ({
    items: [{ price: String(price), indexer, relayIndexer: indexer }],
  });
  return {
    coretimeSaleRenewals: chart(id * 10 + 1),
    coretimeSalePurchases: chart(id * 10 + 2),
    coretimeSaleTimeline: [{ name: "Initialized", indexer }],
  };
}

let root, container, current, broker, reads, respond;
const field = (query) =>
  query.definitions[0].selectionSet.selections[0].name.value;
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  mounted.mockClear();
  useCoretimeQuery.mockClear();
  broker = null;
  reads = [];
  respond = (id, name) => series(id)[name];
  coretimeClient.query.mockImplementation(async ({ query, variables }) => {
    const name = field(query);
    if (name === "coretimeCurrentSale") return { data: { [name]: current } };
    reads.push({ name, ...variables });
    return { data: { [name]: await respond(variables.saleId, name) } };
  });
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount(id) {
  const data = id == null ? {} : series(id);
  const props = {
    coretimeSale: id == null ? null : sale(id),
    coretimeSaleRenewalsChart: data.coretimeSaleRenewals ?? null,
    coretimeSalePurchasesChart: data.coretimeSalePurchases ?? null,
    coretimeSaleTimeline: data.coretimeSaleTimeline ?? [],
  };
  act(() =>
    root.render(
      <PageProvider pageProperties={{ props }}>
        <Overview />
      </PageProvider>,
    ),
  );
}

async function poll(id, changes) {
  current = { ...sale(id), ...changes };
  broker = { toJSON: () => current.info };
  await act(() => vi.advanceTimersByTimeAsync(6000));
}

const text = (selector) => container.querySelector(selector).textContent;
function checkHistory(id, offset) {
  const calls = useCoretimeQuery.mock.calls
    .slice(-2)
    .map(([query, { variables }]) => ({ name: field(query), ...variables }));
  expect(calls).toEqual(
    ["coretimeSalePurchases", "coretimeSaleRenewals"].map((name) => ({
      name,
      saleId: id,
      offset,
      limit: 10,
    })),
  );
}

it("switches history, period, charts and timeline once per new ID without remounting providers", async () => {
  mount(30);
  const mounts = mounted.mock.calls.length;
  const chart = container.querySelector("aside");
  expect(text("aside")).toBe("301/302");
  expect(text("time")).toBe("300");
  act(() =>
    container.querySelectorAll("button").forEach((button) => button.click()),
  );
  await poll(30);
  expect(container.querySelector("aside")).toBe(chart);
  checkHistory(30, 10);
  expect(reads).toEqual([]);
  await poll(31);
  checkHistory(31, 0);
  expect(text("h3")).toBe("Coretime Sale #31");
  expect(container.querySelector("aside")).not.toBe(chart);
  expect(text("output")).toBe("31/31/6231/3298");
  expect(text("aside")).toBe("311/312");
  expect(text("time")).toBe("310");
  await poll(31, { purchaseCount: 4 });
  expect(reads).toEqual([
    { name: "coretimeSaleRenewals", saleId: 31, offset: 0, limit: 2 },
    { name: "coretimeSalePurchases", saleId: 31, offset: 0, limit: 3 },
    { name: "coretimeSaleTimeline", saleId: 31 },
  ]);
  expect(mounted).toHaveBeenCalledTimes(mounts);
});

it("loads sale zero after an empty SSR result", async () => {
  mount(null);
  expect(container.textContent).toContain("No active sale");
  expect(reads).toEqual([]);
  await poll(0);
  checkHistory(0, 0);
  expect(text("output")).toBe("0/0/0/880");
  expect(text("aside")).toBe("1/2");
  expect(text("time")).toBe("0");
  expect(reads).toHaveLength(3);
});

it("clears the previous series immediately and ignores late results from a superseded sale", async () => {
  const slow = Promise.withResolvers();
  respond = async (id, name) => {
    if (id === 31) await slow.promise;
    return series(id)[name];
  };
  mount(30);
  await poll(31);
  expect(text("aside")).toBe("/");
  expect(text("time")).toBe("");
  await poll(32);
  expect(text("aside")).toBe("321/322");
  await act(async () => slow.resolve());
  expect(text("aside")).toBe("321/322");
  expect(text("time")).toBe("320");
  checkHistory(32, 0);
});

it.each([
  ["coretimeSaleRenewals", "/312", "310"],
  ["coretimeSalePurchases", "311/", "310"],
  ["coretimeSaleTimeline", "311/312", ""],
])("keeps other series when %s rejects", async (failed, chart, timeline) => {
  respond = (id, name) => {
    if (name === failed) throw new Error("unavailable");
    return series(id)[name];
  };
  mount(30);
  await poll(31);
  expect(text("aside")).toBe(chart);
  expect(text("time")).toBe(timeline);
  checkHistory(31, 0);
});
