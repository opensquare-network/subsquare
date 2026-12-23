// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoretimeCoresTable from "./index";
import RenewalColumn from "./renewalColumn";
import MyCoretime from "../../myCoretime";

let api, regionBegin, container, root;
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("next-common/context/api", () => ({ useContextApi: () => null }));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => ({
    id: 2,
    info: { regionBegin },
    configuration: { regionLength: 20 },
  }),
}));
vi.mock("../hooks/useAllCoreBrokers", () => ({
  CoreTimeTypes: { BulkCoretime: "Bulk Coretime" },
  default: () => ({
    cores: [{ coreIndex: 9, isTask: true, occupancyType: "Bulk Coretime" }],
  }),
}));
vi.mock("../hooks/useColumnsDef", () => ({ useColumnsDef: () => [] }));
vi.mock("../context/switchTimeContext", () => ({
  SwitchTimeProvider: React.Fragment,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data }) => (
    <div>
      Core #{data[0].coreIndex} <RenewalColumn item={data[0]} />
    </div>
  ),
}));
vi.mock("next-common/context/coretime/hooks/useRelayChainBlockTime", () => ({
  default: () => 6000,
}));
vi.mock("next-common/hooks/ahm/useAhmLatestHeightSnapshot", () => ({
  default: () => ({ latestHeight: 1 }),
}));
vi.mock("next-common/hooks/common/useBlockTimestamp", () => ({
  calculateBlockTimestamp: () => 1000,
}));
vi.mock("next-common/utils/consts/coretime", () => ({
  CORETIME_TIMESLICE_PERIOD: 80,
}));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/utils", () => ({ toPrecision: String }));
vi.mock("next-common/components/valueDisplay", () => ({ default: () => null }));
vi.mock("./taskColumn", () => ({ default: () => null }));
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
vi.mock("../../regions/useRegions", () => ({
  default: () => ({ regions: [{ core: 9, owner: "alice" }] }),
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

function stream() {
  const listeners = [];
  const subscribe = vi.fn((observer) => {
    const listener = { ...observer, unsubscribe: vi.fn() };
    listeners.push(listener);
    return listener;
  });
  return {
    listeners,
    watchValue: () => ({ subscribe }),
    watchEntries: () => ({ subscribe }),
  };
}

function node() {
  return {
    query: {
      Broker: {
        AutoRenewals: stream(),
        PotentialRenewals: stream(),
        InstaPoolContribution: stream(),
      },
    },
  };
}

function potential(when = 100) {
  return {
    args: [{ core: 9, when }],
    value: { completion: { type: "Complete", value: [] } },
  };
}

function render(Component = CoretimeCoresTable) {
  const commits = [];
  act(() =>
    root.render(
      <React.Profiler
        id="view"
        onRender={() => commits.push(container.textContent)}
      >
        <Component />
      </React.Profiler>,
    ),
  );
  return commits[0];
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = node();
  regionBegin = 100;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const labels = /Expires|Renewable|Auto-renew/;

it("waits for both streams, prioritizes auto-renew and re-filters on rollover without resubscribing", () => {
  const { AutoRenewals, PotentialRenewals } = api.query.Broker;
  expect(render()).not.toMatch(labels);
  act(() => PotentialRenewals.listeners[0].next({ entries: [potential()] }));
  expect(container.textContent).not.toMatch(labels);
  act(() => AutoRenewals.listeners[0].next({ value: [{ core: 9 }] }));
  expect(container.textContent).toContain("Auto-renew");
  act(() => AutoRenewals.listeners[0].next({ value: [] }));
  expect(container.textContent).toContain("Renewable");
  regionBegin = undefined;
  expect(render()).not.toMatch(labels);
  regionBegin = 120;
  expect(render()).toContain("Expires");
  expect(AutoRenewals.listeners).toHaveLength(1);
  expect(PotentialRenewals.listeners).toHaveLength(1);
});

it("discards both snapshots on the first commit across disconnect, replacement and return to a previous API", () => {
  render();
  const first = api;
  const { AutoRenewals, PotentialRenewals } = api.query.Broker;
  const auto = AutoRenewals.listeners[0];
  const rights = PotentialRenewals.listeners[0];
  act(() => {
    auto.next({ value: [{ core: 9 }] });
    rights.next({ entries: [] });
  });
  expect(container.textContent).toContain("Auto-renew");
  api = null;
  expect(render()).not.toMatch(labels);
  expect(auto.unsubscribe).toHaveBeenCalledOnce();
  expect(rights.unsubscribe).toHaveBeenCalledOnce();
  api = node();
  expect(render()).not.toMatch(labels);
  act(() => {
    auto.error(new Error("old"));
    rights.next({ entries: [potential()] });
  });
  expect(container.textContent).not.toMatch(
    /Retry|Expires|Renewable|Auto-renew/,
  );
  api = first;
  expect(render()).not.toMatch(labels);
  act(() => {
    AutoRenewals.listeners[1].next({ value: [] });
    PotentialRenewals.listeners[1].next({ entries: [] });
  });
  expect(container.textContent).toContain("Expires");
  act(() => root.render(null));
  expect(AutoRenewals.listeners[1].unsubscribe).toHaveBeenCalledOnce();
  expect(PotentialRenewals.listeners[1].unsubscribe).toHaveBeenCalledOnce();
});

it.each(["AutoRenewals", "PotentialRenewals"])(
  "keeps the core visible and retries both streams after %s fails",
  (name) => {
    render();
    const broker = api.query.Broker;
    const { AutoRenewals, PotentialRenewals } = broker;
    act(() => {
      AutoRenewals.listeners[0].next({ value: [] });
      PotentialRenewals.listeners[0].next({ entries: [potential()] });
      broker[name].listeners[0].error(new Error("offline"));
    });
    expect(container.textContent).toContain("Core #9");
    expect(container.textContent).not.toMatch(labels);
    expect(container.querySelector('[role="alert"]').textContent).toContain(
      "Retry",
    );
    act(() => container.querySelector("button").click());
    expect(AutoRenewals.listeners[0].unsubscribe).toHaveBeenCalledOnce();
    expect(PotentialRenewals.listeners[0].unsubscribe).toHaveBeenCalledOnce();
    act(() => {
      AutoRenewals.listeners[0].next({ value: [{ core: 9 }] });
      PotentialRenewals.listeners[0].error(new Error("late"));
      AutoRenewals.listeners[1].next({ value: [] });
    });
    expect(container.textContent).not.toMatch(
      /Retry|Expires|Renewable|Auto-renew/,
    );
    act(() => PotentialRenewals.listeners[1].next({ entries: [] }));
    expect(container.textContent).toContain("Expires");
  },
);

it("offers retry immediately on subscription setup failure", () => {
  api.query.Broker.AutoRenewals.watchValue = () => {
    throw new Error("offline");
  };
  render();
  expect(container.textContent).toContain("Retry");
  expect(container.textContent).not.toMatch(labels);
});

it("keeps My Cores but hides both renewal counts after failure, then recovers on retry", () => {
  render(MyCoretime);
  const { AutoRenewals, PotentialRenewals, InstaPoolContribution } =
    api.query.Broker;
  act(() => {
    InstaPoolContribution.listeners[0].next({ entries: [] });
    PotentialRenewals.listeners[0].next({ entries: [potential()] });
    AutoRenewals.listeners[0].error(new Error("offline"));
  });
  expect(container.textContent).toContain("My Cores=1");
  expect(container.textContent).not.toMatch(/(Pending Renewals|Auto-renew)=\d/);
  act(() => container.querySelector("button").click());
  expect(InstaPoolContribution.listeners).toHaveLength(1);
  act(() => {
    AutoRenewals.listeners[1].next({ value: [] });
    PotentialRenewals.listeners[1].next({ entries: [potential()] });
  });
  expect(container.textContent).toContain("Pending Renewals=1");
  expect(container.textContent).toContain("Auto-renew=0");
});
