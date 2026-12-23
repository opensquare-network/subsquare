import React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider from "next-common/context/page";
import { coretimeClient } from "next-common/hooks/apollo";
import { fetchCoretimeChainHeight } from "next-common/services/fetchScanHeight";
import getCoretimeCommonProps from "next-common/services/serverSide/getCoretimeCommonProps";
import queryCoretimeCurrentSale from "next-common/services/gql/coretime/currentSale";
import queryCoretimeDetailSale from "next-common/services/gql/coretime/detailSale";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import {
  useCoretimeStatisticsRenewalsDataset,
  useCoretimeStatisticsSalesDataset,
} from "next-common/components/coretime/salePanel/chart/statistics/hooks";
import Overview, { getServerSideProps as overview } from "./pages/coretime";
import Detail, {
  getServerSideProps as detail,
} from "./pages/coretime/sales/[id]";

vi.mock("next-common/hooks/apollo", () => ({
  coretimeClient: { query: vi.fn() },
}));
vi.mock("next-common/services/fetchScanHeight", () => ({
  fetchCoretimeChainHeight: vi.fn(),
}));
vi.mock("next-common/lib/commonProps/fetchCommonData", () => ({
  default: async () => ({}),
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
vi.mock("next-common/utils", () => ({ cn: () => "", toPrecision: Number }));
vi.mock("next-common/hooks/coretime/useCoretimeCustomizedSaleInfo", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/store", () => ({ createStore: vi.fn() }));
vi.mock("next-common/store/reducers", () => ({ commonReducers: {} }));
vi.mock("react-redux", () => ({ Provider: Wrapper }));
vi.mock("next-common/context/chain", () => ({
  default: Wrapper,
  useChain: () => "polkadot-coretime",
  useChainSettings: () => ({}),
}));
vi.mock("next-common/context/api", () => ({ default: Wrapper }));
vi.mock("next-common/context/coretime/common", () => ({ default: Wrapper }));
vi.mock("next-common/context/coretime/sale/provider", async () => {
  const { usePageProps } = await import("next-common/context/page");
  return { default: vi.fn(() => usePageProps().coretimeSale) };
});
vi.mock("next-common/context/coretime/sale", () => ({
  CoretimeActiveSaleProvider: Wrapper,
  CoretimeDetailSaleProvider: Wrapper,
}));
vi.mock("next-common/context/relayInfo", () => ({ default: Wrapper }));
vi.mock("next-common/context/papi", () => ({ PapiProvider: Wrapper }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => "account",
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: Wrapper,
}));
vi.mock("next-common/components/layout/baseLayout", () => ({
  default: Wrapper,
}));
vi.mock("next-common/components/layout/DetailLayout/breadcrumbs", () => ({
  default: ({ breadcrumbs }) =>
    breadcrumbs?.map((item) => item.path ?? item.content).join(" "),
}));
vi.mock("next-common/components/notFoundDetail", () => ({
  default: () => "missing detail",
}));
vi.mock("next-common/components/detail/coretime/sales", () => ({
  default: () => "sale detail",
}));
vi.mock("next-common/components/coretime/salePanel", async () => {
  const { usePageProps } = await import("next-common/context/page");
  return {
    default: function Panel() {
      const { coretimeSale } = usePageProps();
      return `sale panel ${coretimeSale.id}`;
    },
  };
});
vi.mock("next-common/components/coretime/salesHistorySection", () => ({
  default: () => "sale history",
}));

function Wrapper({ children }) {
  return children;
}

function context(id) {
  const params = id == null ? {} : { id };
  return {
    params,
    query: params,
    resolvedUrl: id == null ? "/coretime" : `/coretime/sales/${id}`,
    req: { headers: {} },
    res: {},
  };
}

const delay = {
  height: 20,
  coretimeConfiguration: 40,
  coretimeStatus: 60,
  coretimeCurrentSale: 10,
  coretimeSale: 10,
  coretimeSaleRenewals: 30,
  coretimeSalePurchases: 45,
  coretimeSaleTimeline: 25,
};
const sale = { id: 30, renewalCount: 2, purchaseCount: 3 };
let responses, calls;

async function read(name, variables) {
  calls.push({ name, variables, start: Date.now() });
  await new Promise((resolve) => setTimeout(resolve, delay[name]));
  const value = responses[name];
  if (value instanceof Error) throw value;
  return value;
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.useFakeTimers({ now: 0 });
  calls = [];
  responses = {
    height: 0,
    coretimeConfiguration: { advanceNotice: 5 },
    coretimeStatus: { coreCount: 100 },
    coretimeCurrentSale: sale,
    coretimeSale: sale,
    coretimeSaleRenewals: { items: [{ price: "1" }] },
    coretimeSalePurchases: {
      items: [{ price: "2", relayIndexer: { blockHeight: 402 } }],
    },
    coretimeSaleTimeline: [{ name: "Started" }],
  };
  fetchCoretimeChainHeight.mockImplementation(() => read("height"));
  coretimeClient.query.mockImplementation(async ({ query, variables }) => {
    const name = query.definitions[0].selectionSet.selections[0].name.value;
    return { data: { [name]: await read(name, variables) } };
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function load(page, id) {
  const result = page(context(id));
  // Attach the rejection handler before advancing the fake clock.
  const timer = vi.runAllTimersAsync();
  const [response] = await Promise.all([result, timer]);
  return response.props.pageProperties.props;
}

it.each([
  ["coretimeCurrentSale", overview, Overview, undefined],
  ["coretimeSale", detail, Detail, "030"],
])(
  "starts %s alongside common reads and fans out as soon as the sale arrives",
  async (name, page, Page, id) => {
    const props = await load(page, id);
    expect(props).toMatchObject({
      coretimeScanHeight: 0,
      configuration: responses.coretimeConfiguration,
      status: responses.coretimeStatus,
      coretimeSale: sale,
      coretimeSaleRenewalsChart: responses.coretimeSaleRenewals,
      coretimeSalePurchasesChart: responses.coretimeSalePurchases,
      coretimeSaleTimeline: responses.coretimeSaleTimeline,
    });
    const html = renderToString(
      <PageProvider pageProperties={{ props }}>
        <Page {...props} />
      </PageProvider>,
    );
    expect(html).toContain(id ? "sale detail" : "sale panel");
    if (id) expect(html).toContain("/coretime/sales #030");
    expect(calls).toHaveLength(7);
    expect(calls).toEqual(
      expect.arrayContaining([
        { name, start: 0, variables: id ? { id: 30 } : undefined },
        { name: "height", start: 0, variables: undefined },
        { name: "coretimeConfiguration", start: 0, variables: undefined },
        { name: "coretimeStatus", start: 0, variables: undefined },
        {
          name: "coretimeSaleRenewals",
          start: 10,
          variables: { saleId: 30, offset: 0, limit: 2 },
        },
        {
          name: "coretimeSalePurchases",
          start: 10,
          variables: { saleId: 30, offset: 0, limit: 3 },
        },
        { name: "coretimeSaleTimeline", start: 10, variables: { saleId: 30 } },
      ]),
    );
    expect(Date.now()).toBe(60);
  },
);

it.each([
  ["coretimeCurrentSale", overview, Overview, undefined],
  ["coretimeSale", detail, Detail, "30"],
])(
  "skips both charts and timeline when %s is absent",
  async (name, page, Page, id) => {
    responses[name] = null;
    const props = await load(page, id);
    expect(Date.now()).toBe(60);
    const html = renderToString(
      <PageProvider pageProperties={{ props }}>
        <Page {...props} />
      </PageProvider>,
    );
    expect(html).toContain(id ? "missing detail" : "account");
    expect(html).not.toMatch(/sale panel|sale history/);
    expect(calls.map(({ name }) => name).sort()).toEqual(
      [name, "height", "coretimeConfiguration", "coretimeStatus"].sort(),
    );
    expect(props).toMatchObject({
      coretimeSale: null,
      coretimeSaleRenewalsChart: null,
      coretimeSalePurchasesChart: null,
      coretimeSaleTimeline: [],
    });
  },
);

it("shows a new active sale when the subscription updates an empty overview", () => {
  useCoretimeSale.mockReturnValueOnce(sale);
  const html = renderToString(
    <PageProvider pageProperties={{ props: { coretimeSale: null } }}>
      <Overview />
    </PageProvider>,
  );
  expect(html).toContain("sale panel 30");
});

it("drops incomplete chart and timeline data returned alongside GraphQL errors", async () => {
  const query = coretimeClient.query.getMockImplementation();
  coretimeClient.query.mockImplementation(async (options) => {
    const result = await query(options);
    const name = Object.keys(result.data)[0];
    if (!/Renewals|Purchases|Timeline/.test(name)) return result;
    const error = new Error("partial result");
    if (options.errorPolicy === "none") throw error;
    return { ...result, errors: [error] };
  });
  expect(await load(overview)).toMatchObject({
    coretimeSale: sale,
    coretimeSaleRenewalsChart: null,
    coretimeSalePurchasesChart: null,
    coretimeSaleTimeline: [],
  });
});

it("preserves the shared Apollo policy for subscribers", async () => {
  coretimeClient.query.mockResolvedValue({
    data: { coretimeCurrentSale: sale, coretimeSale: sale },
    errors: [new Error("partial data")],
  });
  await expect(queryCoretimeCurrentSale()).resolves.toEqual(sale);
  await expect(queryCoretimeDetailSale(30)).resolves.toEqual(sale);
});

it.each(["bad", "-1", "1.1", "1e2"])(
  "rejects %s without making any reads",
  async (id) => {
    expect(await detail(context(id))).toEqual({ notFound: true });
    expect(calls).toEqual([]);
  },
);

it.each([
  ["coretimeCurrentSale", overview, undefined],
  ["coretimeSale", detail, "30"],
])("propagates the original %s error", async (name, page, id) => {
  const error = new Error("sale unavailable");
  responses[name] = error;
  await expect(load(page, id)).rejects.toBe(error);
  expect(
    calls.some(({ name }) => /Renewals|Purchases|Timeline/.test(name)),
  ).toBe(false);
});

it("keeps a successful sale, purchase chart and status if other reads fail", async () => {
  responses.coretimeConfiguration = new Error("configuration");
  responses.coretimeSaleRenewals = new Error("renewals");
  responses.coretimeSaleTimeline = new Error("timeline");
  const props = await load(overview);
  expect(props).toMatchObject({
    coretimeSale: sale,
    configuration: null,
    coretimeScanHeight: 0,
    status: responses.coretimeStatus,
    coretimeSaleRenewalsChart: null,
    coretimeSalePurchasesChart: responses.coretimeSalePurchases,
    coretimeSaleTimeline: [],
  });
  function Chart() {
    const options = { initBlockHeightIndex: 1 };
    const renewals = useCoretimeStatisticsRenewalsDataset(options);
    const purchases = useCoretimeStatisticsSalesDataset(options);
    expect(renewals).toEqual([]);
    expect(purchases).toMatchObject([{ x: 1, y: 2 }]);
    return null;
  }
  renderToString(
    <PageProvider pageProperties={{ props }}>
      <Chart />
    </PageProvider>,
  );
});

it("keeps the validated detail ID, zero limits and other results when purchases fail", async () => {
  responses.coretimeSale = { renewalCount: 0 };
  responses.coretimeSalePurchases = new Error("purchases");
  const props = await load(detail, "0");
  expect(props).toMatchObject({
    id: "0",
    coretimeSale: responses.coretimeSale,
    coretimeSaleRenewalsChart: responses.coretimeSaleRenewals,
    coretimeSalePurchasesChart: null,
    coretimeSaleTimeline: responses.coretimeSaleTimeline,
  });
  expect(
    calls
      .filter(({ name }) => /Renewals|Purchases/.test(name))
      .map(({ variables }) => variables),
  ).toEqual(Array(2).fill({ saleId: 0, offset: 0, limit: 0 }));
  expect(
    calls.find(({ name }) => name === "coretimeSaleTimeline").variables,
  ).toEqual({ saleId: 0 });
});

it("normalizes a null timeline and missing common values", async () => {
  responses.coretimeSaleTimeline = null;
  responses.height = undefined;
  responses.coretimeStatus = undefined;
  expect(await load(overview)).toMatchObject({
    coretimeSaleTimeline: [],
    coretimeScanHeight: null,
    status: null,
  });
});

it("keeps common query failures visible to other Coretime pages", async () => {
  responses.coretimeStatus = new Error("status");
  const result = expect(getCoretimeCommonProps()).rejects.toBe(
    responses.coretimeStatus,
  );
  await vi.runAllTimersAsync();
  await result;
});

it.each([
  ["coretimeCurrentSale", overview, undefined],
  ["coretimeSale", detail, "30"],
])(
  "does not report a GraphQL failure as a missing %s",
  async (name, page, id) => {
    const error = new Error("sale resolver failed");
    const query = coretimeClient.query.getMockImplementation();
    coretimeClient.query.mockImplementation(async (options) => {
      const field = options.query.definitions[0].selectionSet.selections[0];
      if (field.name.value !== name) return query(options);
      // Apollo's shared errorPolicy is 'all', so the request can resolve with errors.
      if (options.errorPolicy === "none") throw error;
      return { data: { [name]: null }, errors: [error] };
    });
    await expect(load(page, id)).rejects.toBe(error);
  },
);
