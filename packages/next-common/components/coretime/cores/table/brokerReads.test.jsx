// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoretimeCoresTable from "./index";

let api, sale, storage, root, container;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => sale,
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({
  default: (_, name) => storage[name],
}));
vi.mock("../hooks/useCoretimeRenewalInfo", () => ({
  default: () => ({ autoRenewByCore: {}, renewalByCore: {} }),
}));
vi.mock("../hooks/useColumnsDef", () => ({ useColumnsDef: () => [] }));
vi.mock("../context/switchTimeContext", () => ({
  SwitchTimeProvider: React.Fragment,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ loading, data, noDataText }) => {
    if (loading) return "Loading";
    if (!data.length) return noDataText;
    return data.map((row) => `${row.coreIndex}/${row.occupancyType}`).join(",");
  },
}));

function createApi() {
  return {
    consts: {},
    query: {
      broker: {
        workplan: { entries: vi.fn().mockResolvedValue([]) },
        workload: { entries: vi.fn().mockResolvedValue([]) },
      },
    },
  };
}

function workload(coreIndex, taskId = 42) {
  const key = { args: [{ toNumber: () => coreIndex }] };
  const assignment = { isTask: true, asTask: { toNumber: () => taskId } };
  return [key, [{ assignment }]];
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = createApi();
  storage = {
    leases: { result: [], loading: false },
    reservations: { result: [], loading: false },
  };
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

async function render(regionBegin) {
  sale = { info: { regionBegin }, configuration: { regionLength: 20 } };
  const commits = [];
  await act(async () => {
    root.render(
      <React.Profiler
        id="cores"
        onRender={() => commits.push(container.textContent)}
      >
        <CoretimeCoresTable />
      </React.Profiler>,
    );
  });
  return commits;
}

it("refreshes both reads only on rollover and hides old rows on the first commit", async () => {
  const { workplan, workload: loads } = api.query.broker;
  const plans = Promise.withResolvers();
  loads.entries
    .mockResolvedValueOnce([workload(1)])
    .mockResolvedValueOnce([workload(2)]);
  await render(100);
  await render(100);
  expect(container.textContent).toBe("1/Bulk Coretime");
  workplan.entries.mockReturnValueOnce(plans.promise);
  const commits = await render(120);
  expect(commits[0]).toBe("Loading");
  expect(workplan.entries).toHaveBeenCalledTimes(2);
  expect(loads.entries).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("Loading");
  await act(async () => plans.resolve([]));
  expect(container.textContent).toBe("2/Bulk Coretime");
});

it("ignores a late success even after returning to the same region", async () => {
  const old = Promise.withResolvers();
  api.query.broker.workload.entries
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([workload(2)])
    .mockResolvedValueOnce([workload(3)]);
  await render(100);
  await render(120);
  await render(100);
  await act(async () => old.resolve([workload(1)]));
  expect(container.textContent).toBe("3/Bulk Coretime");
});

it("keeps the replacement API loading through a late failure and hides rows on disconnect", async () => {
  const old = Promise.withResolvers();
  api.query.broker.workplan.entries.mockReturnValueOnce(old.promise);
  await render(100);
  api = createApi();
  const current = Promise.withResolvers();
  api.query.broker.workload.entries.mockReturnValueOnce(current.promise);
  await render(100);
  await act(async () => old.reject(new Error("old API offline")));
  expect(container.textContent).toBe("Loading");
  await act(async () => current.resolve([workload(2)]));
  expect(container.textContent).toBe("2/Bulk Coretime");
  api = null;
  expect((await render(100))[0]).toBe("Loading");
});

it.each(["workplan", "workload"])(
  "retries both reads after %s fails and accepts empty results",
  async (name) => {
    const broker = api.query.broker;
    broker[name].entries.mockRejectedValueOnce(new Error("offline"));
    await render(100);
    expect(container.textContent).toContain("Failed to load cores");
    expect(container.textContent).not.toContain("No cores");
    const retry = container.querySelector("button");
    expect(retry.textContent).toBe("Retry");
    const pending = Promise.withResolvers();
    broker[name].entries.mockReturnValueOnce(pending.promise);
    await act(async () => retry.click());
    expect(container.textContent).toBe("Loading");
    expect(broker.workplan.entries).toHaveBeenCalledTimes(2);
    expect(broker.workload.entries).toHaveBeenCalledTimes(2);
    await act(async () => pending.resolve([]));
    expect(container.textContent).toBe("No cores");
  },
);

it("distinguishes an unavailable read or missing response from empty arrays", async () => {
  api.query.broker.workplan = undefined;
  await render(100);
  expect(container.textContent).toContain("Failed to load cores");
  api = createApi();
  api.query.broker.workload.entries.mockResolvedValueOnce(undefined);
  await render(100);
  expect(container.textContent).toContain("Failed to load cores");
  expect((await render(120))[0]).toBe("Loading");
  expect(container.textContent).toBe("No cores");
});

it("waits for subscriptions and keeps reservation precedence without reloading entries", async () => {
  storage.leases = { loading: true };
  api.query.broker.workload.entries.mockResolvedValue([workload(7)]);
  await render(100);
  expect(container.textContent).toBe("Loading");
  storage.leases = {
    result: [{ toJSON: () => ({ task: 42, until: 120 }) }],
    loading: false,
  };
  await render(100);
  expect(container.textContent).toBe("7/Lease");
  storage.reservations.result = [workload(7)[1]];
  await render(100);
  expect(container.textContent).toBe("7/Reservation");
  expect(api.query.broker.workload.entries).toHaveBeenCalledOnce();
});
