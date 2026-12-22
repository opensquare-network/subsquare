// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CoresTable from "../cores/table";
import ActionColumn from "../cores/table/actionColumn";
import RenewalTimeRange from "./timeRange";

const Sale = React.createContext(null);
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ coretimeSale: sale(100) }),
}));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: function useCoretimeSale() {
    return React.useContext(Sale);
  },
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => papi }));
vi.mock("../cores/hooks/useAllCoreBrokers", () => ({
  CoreTimeTypes: { BulkCoretime: "Bulk Coretime" },
  default: () => ({
    cores: [
      {
        coreIndex: 7,
        isTask: true,
        occupancyType: "Bulk Coretime",
        workplans: [{ timeslice: 125 }],
      },
    ],
  }),
}));
vi.mock("../cores/hooks/useColumnsDef", () => ({ useColumnsDef: () => [] }));
vi.mock("../cores/context/switchTimeContext", () => ({
  SwitchTimeProvider: React.Fragment,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data: [item] }) => (
    <>
      <output>
        {[
          item.startRelayBlock,
          item.endRelayBlock,
          item.workplans[0].endRelayBlock,
          item.renewal?.when,
        ].join("/")}
      </output>
      <ActionColumn item={item} />
    </>
  ),
}));

// Like Radix, unmount menu content when the user chooses an action.
vi.mock("@radix-ui/react-popover", () => ({
  Root: ({ open, onOpenChange, children }) => (
    <>
      <button onClick={() => onOpenChange(true)}>Open</button>
      {open && children}
    </>
  ),
  Trigger: () => null,
  Portal: React.Fragment,
  Content: ({ children }) => children,
}));
vi.mock("@osn/icons/subsquare", () => ({ SystemMore: () => null }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/components/internalDropdown/styled", () => ({
  OptionItem: "button",
  OptionWrapper: "div",
}));
vi.mock("next-common/lib/dynamic/popup", async () => {
  const { default: Popup } = await import("./popup");
  return { default: () => Popup };
});
vi.mock("next-common/components/popupWithSigner", () => ({
  default: "section",
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => ({ realAddress: "alice" }),
}));
vi.mock("next-common/components/popup/fields/signerField", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));
vi.mock("next-common/components/Labeled", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => <strong>{value}</strong>,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 0 }),
}));
vi.mock("next-common/hooks/useAccountTransferrable", () => ({
  default: () => ({ transferrable: "500" }),
}));
vi.mock("next-common/utils", () => ({ toPrecision: (value) => value }));
vi.mock("next-common/utils/checkTransferAmount", () => ({
  checkTransferAmount: vi.fn(),
}));
vi.mock("./tasks", () => ({ default: () => null }));
vi.mock("../regions/context", () => ({ RegionTimeProvider: React.Fragment }));
vi.mock("../regions/timeColumn", () => ({
  default: ({ height }) => <time>{height ?? "-"}</time>,
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: ({ getTxFunc, disabled }) => {
    buildTx = getTxFunc;
    return <button disabled={disabled}>Submit</button>;
  },
}));

function sale(regionBegin) {
  return {
    info: { regionBegin, regionEnd: regionBegin + 20 },
    configuration: { regionLength: 20 },
  };
}

const quote = { completion: { type: "Complete", value: [] }, price: 42n };
const api = {
  consts: { broker: { timeslicePeriod: { toNumber: () => 10 } } },
  tx: { broker: { renew: vi.fn() } },
};
const watches = [];
const papi = {
  query: {
    Broker: {
      AutoRenewals: {
        watchValue: () => ({ subscribe: () => ({ unsubscribe: vi.fn() }) }),
      },
      PotentialRenewals: {
        watchEntries: () => ({
          subscribe: ({ next }) => {
            next({
              entries: [{ args: [{ core: 7, when: 120 }], value: quote }],
            });
            return { unsubscribe: vi.fn() };
          },
        }),
        watchValue: (key, options) => ({
          subscribe: (observer) => {
            const unsubscribe = vi.fn();
            watches.push({ key, options, ...observer, unsubscribe });
            return { unsubscribe };
          },
        }),
      },
    },
  },
};

let root, container, buildTx;
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  watches.length = 0;
  api.tx.broker.renew.mockClear();
  buildTx = undefined;
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function button(label) {
  return [...container.querySelectorAll("button")].find(
    (el) => el.textContent === label,
  );
}

function render(current, onRender = () => {}) {
  act(() =>
    root.render(
      <Sale.Provider value={current}>
        <React.Profiler id="cores" onRender={onRender}>
          <CoresTable />
        </React.Profiler>
      </Sale.Provider>,
    ),
  );
}

function heights() {
  return [...container.querySelectorAll("time")].map((el) => el.textContent);
}

function openMenu() {
  act(() => button("Open").click());
}

function emit(watch, value) {
  act(() => watch.next({ value }));
}

it("matches core and workplan blocks and the Renew menu to the only indexed right, at 120", () => {
  render(sale(100));
  openMenu();
  render(sale(120));
  expect(container.querySelector("output").textContent).toBe(
    "1000/1200/1400/120",
  );
  const watch = watches.at(-1);
  expect(watch.key).toEqual({ core: 7, when: 120 });
  expect(watch.options).toEqual({ at: "best" });
  emit(watch, { completion: { type: "Partial" } });
  expect(button("Renew")).toBeUndefined();
  emit(watch, quote);
  act(() => button("Renew").click());
  expect(heights()).toEqual(["1200", "1400"]);
  expect(button("Submit").disabled).toBe(false);
  buildTx();
  expect(api.tx.broker.renew.mock.calls).toEqual([[7]]);
});

it("does not fall back to SSR while there is no sale and resumes when one arrives", () => {
  render(null);
  openMenu();
  expect(watches).toHaveLength(0);
  expect(container.querySelector("output").textContent).toBe("///");
  render(sale(120));
  expect(watches[0].key.when).toBe(120);
  emit(watches[0], quote);
  expect(button("Renew")).toBeDefined();
  render(null);
  expect(watches[0].unsubscribe).toHaveBeenCalledOnce();
  expect(button("Renew")).toBeUndefined();
});

it("renders the renewal range from the live sale even when the page props are unchanged", () => {
  for (const [current, expected] of [
    [null, ["-", "-"]],
    [sale(120), ["1200", "1400"]],
  ]) {
    act(() =>
      root.render(
        <Sale.Provider value={current}>
          <RenewalTimeRange />
        </Sale.Provider>,
      ),
    );
    expect(heights()).toEqual(expected);
  }
});

it("hides the old quote on the first commit and ignores late values and errors from its subscription", () => {
  render(sale(100));
  openMenu();
  const old = watches[0];
  emit(old, quote);
  expect(button("Renew")).toBeDefined();
  const commits = [];
  render(sale(120), () => commits.push(!!button("Renew")));
  expect(commits[0]).toBe(false);
  expect(old.unsubscribe).toHaveBeenCalledOnce();
  emit(old, quote);
  expect(button("Renew")).toBeUndefined();
  emit(watches[1], quote);
  act(() => old.error(new Error("late error")));
  expect(button("Renew")).toBeDefined();
});

it("rejects replaced and withdrawn quotes even if a submission callback was retained", () => {
  render(sale(120));
  openMenu();
  emit(watches[0], quote);
  act(() => button("Renew").click());
  const original = buildTx;
  emit(watches[0], { ...quote, price: 43n });
  expect(container.querySelector("strong").textContent).toBe("43");
  expect(original).toThrow();
  const updated = buildTx;
  emit(watches[0], undefined);
  expect(button("Submit")).toBeUndefined();
  expect(updated).toThrow();
  expect(api.tx.broker.renew).not.toHaveBeenCalled();
});

it.each([sale(120), null])(
  "keeps a popup through same-period updates but invalidates it when the sale changes to %j",
  (next) => {
    render(sale(100));
    openMenu();
    emit(watches[0], quote);
    act(() => button("Renew").click());
    const popup = container.querySelector("section");
    const oldBuildTx = buildTx;
    render({ ...sale(100), purchaseCount: 1 });
    expect(container.querySelector("section")).toBe(popup);
    expect(button("Submit").disabled).toBe(false);
    expect(watches).toHaveLength(1);
    render(next);
    expect(button("Submit")).toBeUndefined();
    expect(oldBuildTx).toThrow();
    expect(api.tx.broker.renew).not.toHaveBeenCalled();
    render(sale(100));
    expect(button("Submit")).toBeUndefined();
  },
);
