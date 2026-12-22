// @vitest-environment jsdom
import React, { useContext, useState } from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coretimeClient } from "next-common/hooks/apollo";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import CoretimeSaleSummary from "next-common/components/coretime/salePanel/summary";
import Active from "./activeSubscriber";
import Detail from "./detailSubscriber";

vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ blockTime: "6000" }),
}));
vi.mock("next-common/hooks/apollo", () => ({
  coretimeClient: { query: vi.fn() },
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({ default: vi.fn() }));
vi.mock("./provider", () => ({
  useSharedCoretimeSale: () => [useContext(SaleContext), publish],
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/coretime/salePanel/summary/columns/currentPrice",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/coretime/salePanel/summary/columns/availableCores",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/coretime/salePanel/summary/columns/currentPhase",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/coretime/salePanel/summary/columns/totalPeriod",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/coretime/salePanel/summary/columns/regions",
  () => ({ default: () => null }),
);

const sale = {
  id: 30,
  totalRevenue: "1",
  info: { regionBegin: 433725, coresSold: 37 },
  configuration: { advanceNotice: 10 },
};
const updated = { ...sale, totalRevenue: "2" };
const chainInfo = { ...sale.info, coresSold: 38 };
const query = coretimeClient.query;
const SaleContext = React.createContext(null);
const publish = vi.fn();
let root, container, current, setSale;

function Harness({ Subscriber, initial }) {
  const [sale, set] = useState(initial);
  React.useLayoutEffect(() => {
    current = sale;
    setSale = set;
  }, [sale]);
  return (
    <SaleContext.Provider value={sale}>
      <Subscriber>
        <CoretimeSaleSummary />
      </Subscriber>
    </SaleContext.Provider>
  );
}

function mount(Subscriber, initial = sale) {
  act(() => root.render(<Harness Subscriber={Subscriber} initial={initial} />));
}

function tick(blocks = 1) {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(6000 * blocks);
  });
}

function status() {
  return container.querySelector("[role=status]")?.textContent;
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  query.mockReset();
  publish.mockReset().mockImplementation((next) => setSale(next));
  useSubStorage.mockReturnValue({
    loading: false,
    result: { toJSON: () => chainInfo },
  });
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each([
  ["coretimeCurrentSale", Active],
  ["coretimeSale", Detail],
])("%s polling", (field, Subscriber) => {
  const response = (value) => ({ data: { [field]: value } });

  it("skips overlapping ticks and resumes after a slow response", async () => {
    const slow = Promise.withResolvers();
    query
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValue(response(updated));
    mount(Subscriber);
    await tick(3);
    expect(query).toHaveBeenCalledTimes(1);
    await act(async () => slow.resolve(response(updated)));
    expect(current.totalRevenue).toBe("2");
    await tick();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it.each([
    "503",
    "null",
    "missing configuration",
    "missing info",
    "missing ID",
    "wrong sale",
  ])(
    "keeps the last good sale on %s, shows one warning and recovers",
    async (failure) => {
      query.mockResolvedValueOnce(response(updated));
      const invalid = {
        null: null,
        "missing configuration": { ...sale, configuration: null },
        "missing info": { ...sale, info: null },
        "missing ID": { ...sale, id: null },
        "wrong sale": { ...sale, id: 29 },
      };
      if (failure === "503") query.mockRejectedValueOnce(new Error("503"));
      else query.mockResolvedValueOnce(response(invalid[failure]));
      query.mockResolvedValue(response({ ...sale, totalRevenue: "3" }));
      mount(Subscriber);
      await tick();
      const lastGood = current;
      expect(lastGood.totalRevenue).toBe("2");
      expect(status()).toBeUndefined();
      await tick();
      expect(current).toBe(lastGood);
      expect(status()).toMatch(/retry/i);
      await tick();
      expect(current.totalRevenue).toBe("3");
      expect(status()).toBeUndefined();
      expect(query).toHaveBeenCalledWith(
        expect.objectContaining({ errorPolicy: "none" }),
      );
    },
  );

  it("ignores completion after unmount and clears the timer", async () => {
    const pending = Promise.withResolvers();
    query.mockReturnValue(pending.promise);
    mount(Subscriber);
    await tick();
    act(() => root.render(null));
    await act(async () => pending.resolve(response(updated)));
    await tick(2);
    expect(query).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();
  });

  it("does not schedule polls for a final sale", async () => {
    query.mockResolvedValue(response(updated));
    mount(Subscriber, { ...sale, isFinal: true });
    await tick(2);
    expect(query).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops after receiving the final snapshot", async () => {
    query.mockResolvedValue(response({ ...updated, isFinal: true }));
    mount(Subscriber);
    await tick();
    expect(current.isFinal).toBe(true);
    await tick(2);
    expect(query).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("drops a late response after switching sales", async () => {
    const old = Promise.withResolvers();
    query
      .mockReturnValueOnce(old.promise)
      .mockResolvedValue(response({ ...updated, id: 31 }));
    mount(Subscriber);
    await tick();
    act(() => setSale({ ...sale, id: 31 }));
    await tick();
    expect(current.totalRevenue).toBe("2");
    await act(async () => old.resolve(response(sale)));
    expect(current.id).toBe(31);
    expect(status()).toBeUndefined();
  });

  it("ignores a rejection after the sale becomes final", async () => {
    const old = Promise.withResolvers();
    query.mockReturnValue(old.promise);
    mount(Subscriber);
    await tick();
    act(() => setSale({ ...sale, isFinal: true }));
    await act(async () => old.reject(new Error("503")));
    expect(status()).toBeUndefined();
    expect(current.isFinal).toBe(true);
  });
});

it("does not poll a missing detail and accepts ID zero", async () => {
  query.mockResolvedValue({ data: { coretimeSale: { ...updated, id: 0 } } });
  mount(Detail, null);
  await tick();
  expect(query).not.toHaveBeenCalled();
  act(() => setSale({ ...sale, id: 0 }));
  await tick();
  expect(current.totalRevenue).toBe("2");
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({ variables: { id: 0 } }),
  );
});

it("waits for broker saleInfo on an empty overview and keeps following the chain", async () => {
  query.mockResolvedValue({ data: { coretimeCurrentSale: updated } });
  useSubStorage.mockReturnValue({ loading: true });
  mount(Active, null);
  await tick();
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({ context: { queryDeduplication: false } }),
  );
  expect(current).toBeNull();
  useSubStorage.mockReturnValue({ result: { toJSON: () => chainInfo } });
  mount(Active);
  expect(current).toEqual({ ...updated, info: chainInfo });
  useSubStorage.mockReturnValue({
    result: { toJSON: () => ({ ...chainInfo, coresSold: 39 }) },
  });
  mount(Active);
  expect(current.info.coresSold).toBe(39);
});

it("accepts the next current sale but never a different detail ID", async () => {
  const info = { ...chainInfo, regionBegin: 438765 };
  const next = { ...updated, id: 31, info };
  query.mockResolvedValue({
    data: { coretimeSale: next, coretimeCurrentSale: next },
  });
  mount(Detail);
  await tick();
  expect(current).toBe(sale);
  expect(status()).toMatch(/retry/i);
  mount(Active);
  await tick();
  expect(current).toBe(sale);
  expect(status()).toMatch(/retry/i);
  useSubStorage.mockReturnValue({ result: { toJSON: () => info } });
  mount(Active);
  expect(current).toEqual(next);
  expect(status()).toBeUndefined();
});
