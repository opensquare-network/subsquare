// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider from "next-common/context/page";
import { getBlockTimeByHeight } from "next-common/utils/blockTime";
import SchedulerTable from "./table";
import { SelfContainedScheduledTreasurySpendPrompt } from "./scheduledTreasurySpendPrompt";

let root, container, migrated, relay, local, api, agendas;
vi.mock("next-common/hooks/relayScanHeight", () => ({
  useRelayChainLatestHeight: () => relay,
}));
vi.mock("next-common/hooks/height", () => ({ default: () => local }));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => migrated,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({
    assethubMigration: migrated ? { relayBlockTime: 6000 } : null,
  }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api }),
}));
vi.mock("next-common/utils/blockTime", () => ({
  getBlockTimeByHeight: vi.fn(async () => 0),
}));
vi.mock("react-redux", () => ({ useSelector: () => 12000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("./context", () => ({
  ExecutionTimeProvider: ({ children }) => children,
  useExecutionTimeContext: () => ({ isTime: true }),
}));
vi.mock("./callColumnContent", () => ({ default: () => null }));
vi.mock("next-common/components/time/timeAge", () => ({
  default: ({ time }) => <time>{time}</time>,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data, columnsDef }) =>
    data.map((row) => (
      <div key={row.blockNumber}>
        {columnsDef[0].render(row)}
        {columnsDef[1].render(row)}
      </div>
    )),
}));
vi.mock("next-common/utils", () => ({ toPrecision: vi.fn() }));
vi.mock("next-common/components/valueDisplay", () => ({ default: vi.fn() }));
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "div",
}));
vi.mock("next-common/utils/consts/asset", () => ({ SYMBOL_DECIMALS: {} }));
vi.mock("next-common/utils/constants", () => ({ CACHE_KEY: {} }));
vi.mock("next-common/asset", () => ({ ASSET_HUB_GENERAL_INDEX_SYMBOL: {} }));
vi.mock("next-common/components/scrollPrompt", () => ({}));
vi.mock("@osn/icons/subsquare", () => ({}));
vi.mock("next-common/hooks/usePromptVisibility", () => ({
  default: () => ({ visible: true }),
}));
vi.mock("next-common/hooks/useScheduledSpends", () => ({
  default: (rows) => {
    agendas = rows;
    return { count: 0 };
  },
}));

const entry = (height, period) => ({
  keyArgs: [height],
  value: [{ maybe_periodic: period }],
});
const now = 1700000000000;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  migrated = true;
  relay = null;
  local = 24568365;
  api = {
    query: {
      Scheduler: {
        Agenda: {
          getEntries: vi.fn(async () => [
            entry(33397460, [1000, 19823]),
            entry(34364739),
            entry(34364749, [10, 2]),
          ]),
        },
      },
    },
  };
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
async function render(Component = SchedulerTable, relayScanHeight = 34364739) {
  await act(async () =>
    root.render(
      <PageProvider pageProperties={{ scanHeight: 24568365, relayScanHeight }}>
        <Component />
      </PageProvider>,
    ),
  );
}

it("filters at the relay height and estimates execution and intervals in relay blocks", async () => {
  await render();
  expect(container.querySelectorAll("time")).toHaveLength(1);
  expect(container.querySelector("time").textContent).toBe(String(now + 60000));
  expect(container.textContent).toContain("1min");
  expect(agendas.map((a) => a.blockNumber)).toEqual([34364749]);
});

it("never looks up relay block hashes on Asset Hub for periodic rows", async () => {
  relay = 34364739;
  await render();
  expect(getBlockTimeByHeight).not.toHaveBeenCalled();
});

it.each([
  ["Scheduler", SchedulerTable],
  ["Spends", SelfContainedScheduledTreasurySpendPrompt],
])(
  "keeps %s aligned with live relay height without restarting unchanged spend queries",
  async (_, Component) => {
    await render(Component);
    const previous = agendas;
    expect(previous.map((a) => a.blockNumber)).toEqual([34364749]);
    relay = 34364740;
    await render(Component);
    expect(agendas).toBe(previous);
    relay = 34364749;
    await render(Component);
    expect(agendas).toEqual([]);
    expect(api.query.Scheduler.Agenda.getEntries).toHaveBeenCalledOnce();
  },
);

it.each([null, 0])(
  "waits for the relay stream when the initial relay height is %s",
  async (unavailable) => {
    await render(SchedulerTable, unavailable);
    expect(agendas).toEqual([]);
    relay = 34364739;
    await render(SchedulerTable, unavailable);
    expect(agendas).toHaveLength(1);
    expect(container.querySelector("time").textContent).toBe(
      String(now + 60000),
    );
  },
);

it("uses local height and block time on non-migrated chains", async () => {
  migrated = false;
  local = 33397455;
  relay = 34364739;
  await render();
  expect(agendas).toHaveLength(3);
  expect(container.querySelector("time").textContent).toBe(String(now + 60000));
  expect(container.textContent).toContain("3hrs 20mins");
});
