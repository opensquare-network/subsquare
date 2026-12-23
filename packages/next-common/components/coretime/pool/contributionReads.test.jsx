// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoretimePool from "./index";
import MyCoretime from "../myCoretime";

let api, container, root, lastTimeslice;
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({
    consts: { broker: { timeslicePeriod: { toNumber: () => 80 } } },
  }),
}));
vi.mock("next-common/context/coretime/status", () => ({
  default: () => ({ lastTimeslice, systemPoolSize: 80, privatePoolSize: 160 }),
}));
vi.mock("next-common/context/coretime/hooks/useRelayChainBlockTime", () => ({
  default: () => 6000,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("../regions/context", () => ({ RegionTimeProvider: React.Fragment }));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs }) =>
    tabs.map(({ value, label, content }) => (
      <div key={value}>
        {label}
        {content}
      </div>
    )),
}));
vi.mock("./poolSizeChart", () => ({
  default: ({ onDaysChange }) => (
    <button id="window" onClick={() => onDaysChange(30)}>
      30d
    </button>
  ),
}));
vi.mock("./contributions", () => ({
  default: ({ contributions, loading }) =>
    loading
      ? "Loading"
      : contributions
          .map(({ core, status }) => `#${core}/${status}`)
          .join(",") || "No pool contributions",
}));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => ({
    id: 2,
    info: { regionBegin: 100 },
    configuration: { regionLength: 20 },
  }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "alice",
}));
vi.mock("next-common/utils/isSameAddress", () => ({
  isSameAddress: (a, b) => a === b,
}));
vi.mock("next-common/hooks/apollo", () => ({
  useCoretimeQuery: () => ({ loading: false }),
}));
vi.mock("next-common/services/gql/coretime/consts", () => ({
  GET_MY_CORETIME_PAID_CORES: {},
}));
vi.mock("../regions/useRegions", () => ({ default: () => ({ regions: [] }) }));
vi.mock("../cores/hooks/useCoretimeRenewalInfo", () => ({
  default: () => ({
    autoRenewByCore: {},
    renewalByCore: { 9: { core: 9 } },
    loading: false,
  }),
}));
vi.mock("next-common/components/styled/containers/neutralPanel", () => ({
  NeutralPanel: "div",
}));
vi.mock("next-common/components/styled/layout/divider", () => ({
  default: "hr",
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: "div",
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ title, children }) => (
    <div>
      {title}={children}
    </div>
  ),
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("@osn/icons/subsquare", () => ({ SystemLoadingDots: () => "Loading" }));

function node() {
  const listeners = [];
  const watchEntries = vi.fn(() => ({
    subscribe(observer) {
      const listener = { ...observer, unsubscribe: vi.fn() };
      listeners.push(listener);
      return listener;
    },
  }));
  return {
    listeners,
    query: {
      Broker: {
        InstaPoolContribution: { watchEntries },
        InstaPoolHistory: { getValues: vi.fn().mockResolvedValue([]) },
      },
    },
  };
}

function entry(core = 9, begin = 100, payee = "alice") {
  return {
    args: [{ core, begin, mask: "0xff" }],
    value: { payee, length: 10 },
  };
}

async function render(Component) {
  const commits = [];
  await act(async () => {
    root.render(
      <React.Profiler
        id="view"
        onRender={() => commits.push(container.textContent)}
      >
        <Component />
      </React.Profiler>,
    );
  });
  return commits[0];
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = node();
  lastTimeslice = 105;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

for (const [name, Component, ready, empty] of [
  ["Pool", CoretimePool, "#9/Active", "Contributions (0)"],
  ["My Coretime", MyCoretime, "My Cores=1", "My Cores=0"],
]) {
  it(`${name} drops old contributions on the first commit and ignores late events, including on return to the same API`, async () => {
    await render(Component);
    const first = api;
    const old = first.listeners[0];
    act(() => old.next({ entries: [entry()] }));
    expect(container.textContent).toContain(ready);
    api = null;
    expect(await render(Component)).not.toContain(ready);
    expect(old.unsubscribe).toHaveBeenCalledOnce();
    api = node();
    expect(await render(Component)).toContain("Loading");
    act(() => {
      old.next({ entries: [entry()] });
      old.error(new Error("late"));
    });
    expect(container.textContent).toContain("Loading");
    expect(container.textContent).not.toContain("Retry");
    act(() => api.listeners[0].next({ entries: [] }));
    expect(container.textContent).toContain(empty);
    api = first;
    expect(await render(Component)).toContain("Loading");
    act(() => old.next({ entries: [entry()] }));
    expect(container.textContent).not.toContain(ready);
    act(() => root.render(null));
    expect(first.listeners[1].unsubscribe).toHaveBeenCalledOnce();
  });

  it(`${name} distinguishes failed and empty contributions and retries without stale rows`, async () => {
    await render(Component);
    const old = api.listeners[0];
    act(() => old.next({ entries: [entry()] }));
    act(() => old.error(new Error("offline")));
    expect(container.textContent).not.toContain(ready);
    expect(container.textContent).not.toContain(empty);
    expect(container.textContent).not.toMatch(
      /No pool contributions|Pending Renewals=\d|Auto-renew=\d/,
    );
    expect(container.textContent).toContain(
      Component === MyCoretime ? "My Regions=0" : "System pool=1 cores",
    );
    const retry = container.querySelector('[role="alert"] button');
    expect(retry.textContent).toBe("Retry");
    act(() => retry.click());
    expect(old.unsubscribe).toHaveBeenCalledOnce();
    act(() => old.next({ entries: [entry()] }));
    expect(container.textContent).toContain("Loading");
    expect(container.textContent).not.toContain(ready);
    act(() => api.listeners[1].next({ entries: [] }));
    expect(container.textContent).toContain(empty);
    expect(container.textContent).not.toContain("Retry");
    if (Component === CoretimePool) {
      expect(container.textContent).toContain("No pool contributions");
      expect(
        api.query.Broker.InstaPoolHistory.getValues,
      ).toHaveBeenCalledOnce();
    }
  });
}

it("handles synchronous setup failure and missing entries without claiming an empty pool", async () => {
  api.query.Broker.InstaPoolContribution.watchEntries.mockImplementationOnce(
    () => {
      throw new Error("offline");
    },
  );
  await render(CoretimePool);
  act(() => container.querySelector('[role="alert"] button').click());
  act(() => api.listeners[0].next({}));
  expect(container.textContent).toContain("Retry");
  expect(container.textContent).not.toContain("Contributions (0)");
});

it("recomputes statuses and refreshes history windows without replacing the contribution subscription", async () => {
  await render(CoretimePool);
  act(() =>
    api.listeners[0].next({ entries: [entry(), entry(7, 110, "bob")] }),
  );
  expect(container.textContent).toContain("#7/Upcoming,#9/Active");
  await act(async () => container.querySelector("#window").click());
  expect(api.query.Broker.InstaPoolHistory.getValues).toHaveBeenCalledTimes(2);
  lastTimeslice = 111;
  await render(CoretimePool);
  expect(container.textContent).toContain("#7/Active,#9/Expired");
  expect(
    api.query.Broker.InstaPoolContribution.watchEntries,
  ).toHaveBeenCalledOnce();
  expect(api.listeners[0].unsubscribe).not.toHaveBeenCalled();
});

it("counts distinct cores paid to the current address including their renewal rights", async () => {
  await render(MyCoretime);
  act(() =>
    api.listeners[0].next({
      entries: [entry(), entry(9, 110), entry(7, 110, "bob")],
    }),
  );
  expect(container.textContent).toContain("My Cores=1");
  expect(container.textContent).toContain("Pending Renewals=1");
});
