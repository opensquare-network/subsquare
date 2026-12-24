// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoretimeCoresTable from "./index";
import RenewalColumn from "./renewalColumn";
import MyCoretime from "../../myCoretime";
import useRegions from "../../regions/useRegions";
import useCoretimeRenewalInfo from "../hooks/useCoretimeRenewalInfo";

let api, regionBegin, container, root;
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({
    consts: { broker: { timeslicePeriod: { toNumber: () => 80 } } },
  }),
}));
vi.mock("next-common/context/coretime/status", () => ({
  default: () => ({ lastTimeslice: 90 }),
}));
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
    watchValue: vi.fn(() => ({ subscribe })),
    watchEntries: vi.fn(() => ({ subscribe })),
  };
}

function node() {
  return {
    query: {
      Broker: {
        Regions: stream(),
        AutoRenewals: stream(),
        PotentialRenewals: stream(),
        InstaPoolContribution: stream(),
      },
    },
  };
}

function region(owner = "alice") {
  return {
    args: [{ core: 9, begin: 80, mask: "0xff" }],
    value: { owner, end: 100 },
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

it("watches live regions and renewals at best while keeping pool contributions finalized", () => {
  render(MyCoretime);
  const { Regions, AutoRenewals, PotentialRenewals, InstaPoolContribution } =
    api.query.Broker;
  expect
    .soft(Regions.watchEntries)
    .toHaveBeenCalledExactlyOnceWith({ at: "best" });
  expect
    .soft(AutoRenewals.watchValue)
    .toHaveBeenCalledExactlyOnceWith({ at: "best" });
  expect
    .soft(PotentialRenewals.watchEntries)
    .toHaveBeenCalledExactlyOnceWith({ at: "best" });
  expect(InstaPoolContribution.watchEntries).toHaveBeenCalledExactlyOnceWith();
});

it("replaces ownership and renewal rights on a same-height best fork", () => {
  render(MyCoretime);
  const { Regions, AutoRenewals, PotentialRenewals, InstaPoolContribution } =
    api.query.Broker;
  function update(hash, owner, auto, entries) {
    const block = { number: 123, hash };
    act(() => {
      Regions.listeners[0].next({ block, entries: [region(owner)] });
      AutoRenewals.listeners[0].next({ block, value: auto });
      PotentialRenewals.listeners[0].next({ block, entries });
    });
  }
  act(() => InstaPoolContribution.listeners[0].next({ entries: [] }));
  update("a", "alice", [{ core: 9 }], [potential()]);
  expect(container.textContent).toContain("Auto-renew=1");
  update("b", "alice", [], [potential()]);
  expect(container.textContent).toContain("Auto-renew=0");
  expect(container.textContent).toContain("Pending Renewals=1");
  update("c", "alice", [], []);
  expect(container.textContent).toContain("Pending Renewals=0");
  update("d", "bob", [], []);
  expect(container.textContent).toContain("My Regions=0");
  expect(container.textContent).toContain("My Cores=0");
});

it("keeps region rows and renewal indexes stable on unchanged best blocks", () => {
  let rows, renewal, auto;
  function View() {
    rows = useRegions().regions;
    const info = useCoretimeRenewalInfo();
    renewal = info.renewalByCore;
    auto = info.autoRenewByCore;
    return null;
  }
  render(View);
  const { Regions, AutoRenewals, PotentialRenewals } = api.query.Broker;
  const owned = region();
  const right = potential();
  const value = [{ core: 9 }];
  function emit(deltas) {
    act(() => {
      Regions.listeners[0].next({ entries: [owned], deltas });
      PotentialRenewals.listeners[0].next({ entries: [right], deltas });
      AutoRenewals.listeners[0].next({ value });
    });
  }
  emit();
  const previous = { rows, renewal, auto };
  emit(null);
  expect(rows).toBe(previous.rows);
  expect(renewal).toBe(previous.renewal);
  expect(auto).toBe(previous.auto);
});

it("hides regions immediately on node replacement and ignores late messages", () => {
  function View() {
    const { regions, loading } = useRegions();
    return loading ? "Loading" : regions[0]?.owner ?? "Empty";
  }
  render(View);
  const old = api.query.Broker.Regions.listeners[0];
  act(() => old.next({ entries: [region()] }));
  expect(container.textContent).toBe("alice");
  api = node();
  expect(render(View)).toBe("Loading");
  expect(old.unsubscribe).toHaveBeenCalledOnce();
  const current = api.query.Broker.Regions.listeners[0];
  act(() => current.next({ entries: [region("bob")] }));
  act(() => old.next({ entries: [region()] }));
  expect(container.textContent).toBe("bob");
  act(() => current.next({ entries: [] }));
  expect(container.textContent).toBe("Empty");
  act(() => root.render(null));
  expect(current.unsubscribe).toHaveBeenCalledOnce();
});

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
    expect(container.querySelector("[role=alert]").textContent).toContain(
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
  const { Regions, AutoRenewals, PotentialRenewals, InstaPoolContribution } =
    api.query.Broker;
  act(() => {
    Regions.listeners[0].next({ entries: [region()] });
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
