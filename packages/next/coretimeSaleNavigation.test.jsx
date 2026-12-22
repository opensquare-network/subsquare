// @vitest-environment jsdom
import React, { useEffect, useState } from "react";
import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider, { usePageProps } from "next-common/context/page";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useCoretimeConfiguration from "next-common/context/coretime/configuration";
import useCoretimeStatus from "next-common/context/coretime/status";
import { useCoretimeStatisticsSalesDataset } from "next-common/components/coretime/salePanel/chart/statistics/hooks";
import { coretimeClient } from "next-common/hooks/apollo";
import Detail from "./pages/coretime/sales/[id]";

vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/services/serverSide/getCoretimeSaleProps", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { coretime: true } }),
}));
vi.mock("next-common/utils/generateLayoutRawTitle", () => ({
  default: String,
}));
vi.mock("next-common/utils", () => ({ cn: () => "", toPrecision: Number }));
vi.mock("next-common/store", () => ({ createStore: vi.fn() }));
vi.mock("next-common/store/reducers", () => ({ commonReducers: {} }));
vi.mock("react-redux", () => ({ Provider: OuterProvider }));
vi.mock("next-common/context/chain", () => ({
  default: OuterProvider,
  useChain: () => "polkadot-coretime",
  useChainSettings: () => ({ blockTime: 12000 }),
}));
vi.mock("next-common/context/api", () => ({ default: OuterProvider }));
vi.mock("next-common/context/relayInfo", () => ({ default: OuterProvider }));
vi.mock("next-common/hooks/common/useSubStorage", () => ({
  default: () => ({ loading: true }),
}));
vi.mock("next-common/hooks/apollo", () => ({
  coretimeClient: { query: vi.fn() },
}));
vi.mock("next-common/components/layout/baseLayout", () => ({
  default: ({ seoInfo, children }) => (
    <>
      <header>{seoInfo.title}</header>
      {children}
    </>
  ),
}));
vi.mock("next-common/components/layout/DetailLayout/breadcrumbs", () => ({
  default: () => null,
}));
vi.mock("next-common/components/notFoundDetail", () => ({
  default: () => null,
}));
vi.mock("next-common/components/styled/containers/neutralPanel", () => ({
  NeutralPanel: "section",
}));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: "hr",
}));
vi.mock("next-common/components/tags/state/styled", () => ({
  ClosedTag: "span",
}));
vi.mock("next-common/components/detail/coretime/sales/panel/summary", () => ({
  default: Summary,
}));
vi.mock("next-common/components/coretime/salePanel/summary", () => ({
  default: Summary,
}));
vi.mock("next-common/components/coretime/salePanel/chart", () => ({
  default: Chart,
}));
vi.mock("next-common/components/coretime/salesHistorySection", () => ({
  default: History,
}));

const mounted = vi.fn();
function OuterProvider({ children }) {
  useEffect(() => {
    mounted();
  }, []);
  return children;
}

function Summary() {
  const sale = useCoretimeSale();
  const config = useCoretimeConfiguration();
  const status = useCoretimeStatus();
  return (
    <output>
      {sale.totalRevenue}/{config.advanceNotice}/{status.coreCount}
    </output>
  );
}

function Chart() {
  const { relayIndexer } = useCoretimeSale();
  const [point] = useCoretimeStatisticsSalesDataset({
    initBlockHeightIndex: relayIndexer.blockHeight / 201,
  });
  return (
    <aside>
      {point.x}/{point.y}
    </aside>
  );
}

function History() {
  const { coretimeSale, coretimeSaleTimeline } = usePageProps();
  const [page, setPage] = useState(1);
  return (
    <button onClick={() => setPage(2)}>
      {coretimeSale.id}/{coretimeSaleTimeline[0].indexer.blockHeight}/{page}
    </button>
  );
}

function sale(id, totalRevenue = String(id)) {
  return {
    id,
    totalRevenue,
    info: { saleStart: id },
    configuration: { advanceNotice: id },
    relayIndexer: { blockHeight: id * 201 },
  };
}

let root, container;
function visit(id) {
  const props = {
    coretimeSale: sale(id),
    status: { coreCount: id },
    coretimeSalePurchasesChart: {
      items: [
        { price: String(id), relayIndexer: { blockHeight: id * 201 + 1 } },
      ],
    },
    coretimeSaleTimeline: [{ indexer: { blockHeight: id * 10 } }],
  };
  act(() =>
    root.render(
      <PageProvider pageProperties={{ props }}>
        <Detail {...props} />
      </PageProvider>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  mounted.mockClear();
  coretimeClient.query.mockReset();
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const text = (selector) => container.querySelector(selector).textContent;

it("switches the entire detail together on 30 → 31 → 30 while keeping outer providers mounted", () => {
  visit(30);
  const mounts = mounted.mock.calls.length;
  for (const id of [31, 30]) {
    act(() => container.querySelector("button").click());
    visit(id);
    expect(text("header")).toBe(`Coretime Sale #${id}`);
    expect(text("h3")).toBe(text("header"));
    expect(text("output")).toBe(`${id}/${id}/${id}`);
    expect(text("aside")).toBe(`1/${id}`);
    expect(text("button")).toBe(`${id}/${id * 10}/1`);
    expect(mounted).toHaveBeenCalledTimes(mounts);
  }
});

it("preserves same-sale state but isolates old polls even after returning to the same ID", async () => {
  const requests = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    defaultOptions: { query: { fetchPolicy: "no-cache" } },
    link: new ApolloLink(
      ({ variables }) =>
        new Observable((observer) => {
          requests.push((revenue) => {
            observer.next({
              data: { coretimeSale: sale(variables.id, revenue) },
            });
            observer.complete();
          });
        }),
    ),
  });
  coretimeClient.query.mockImplementation((options) => client.query(options));
  visit(30);
  act(() => container.querySelector("button").click());
  visit(30);
  expect(text("button")).toBe("30/300/2");
  await act(() => vi.advanceTimersByTimeAsync(12000));
  visit(31);
  visit(30);
  await act(() => vi.advanceTimersByTimeAsync(12000));
  expect(requests).toHaveLength(2);
  await act(async () => requests[1]("fresh"));
  expect(text("output")).toBe("fresh/30/30");
  await act(async () => requests[0]("stale"));
  expect(text("output")).toBe("fresh/30/30");
  client.stop();
});
