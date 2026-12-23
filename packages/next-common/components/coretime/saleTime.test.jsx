// @vitest-environment jsdom
import { env } from "node:process";
import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider from "next-common/context/page";
import StatusTag from "next-common/components/tags/state/status";
import StartTime from "../detail/coretime/sales/panel/summary/columns/startTime";
import EndTime from "../detail/coretime/sales/panel/summary/columns/endTime";
import StartAt from "./salePanel/summary/columns/totalPeriod/startAt";
import EndAt from "./salePanel/summary/columns/totalPeriod/endAt";
import {
  CoretimeSalesHistoryTimeBlock,
  CoretimeSalesHistoryTimeRange,
} from "./sales/history/timeRange";
import CoretimeSalesHistorySection from "./salesHistorySection";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children, content }) => (
    <>
      {children}
      <aside>{content}</aside>
    </>
  ),
}));
vi.mock("next-common/components/links/explorerLink", () => ({
  default: ({ children }) => <a>{children}</a>,
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ children }) => <section>{children}</section>,
}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: () => sale,
}));
vi.mock("next-common/context/coretime/hooks/useCoretimeSaleEnd", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/context/coretime/hooks/useCoretimeSaleIsInterlude",
  () => ({ default: () => ({}) }),
);
vi.mock("next-common/context/coretime/hooks/useRelayChainBlockTime", () => ({
  default: () => 6000,
}));
vi.mock("next-common/hooks/coretime/useIsCoretimeUseRCBlockNumber", () => ({
  default: () => true,
}));
vi.mock("react-redux", () => ({ useSelector: () => 12000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("../styled/containers/neutralPanel", () => ({ NeutralPanel: "div" }));
vi.mock("./salesHistorySection/purchases", () => ({ default: () => null }));
vi.mock("./salesHistorySection/renewals", () => ({ default: () => null }));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs }) => (
    <div hidden>{tabs.find(({ value }) => value === "timeline").content}</div>
  ),
}));
vi.mock("next-common/components/tags/state/styled", () => ({
  StartTag: "start-tag",
  ClosedTag: "closed-tag",
}));
vi.mock("next-common/components/timeline", () => ({
  default: ({ data }) =>
    data.map(({ time, timeAgo, status }) => (
      <div key={status.value}>
        <time title={timeAgo}>{time}</time>
        <StatusTag {...status} />
      </div>
    )),
}));

const start = Date.UTC(2026, 11, 13, 19, 42, 6);
const end = Date.UTC(2026, 11, 14, 15, 24, 24);
const sale = {
  initIndexer: { blockTime: start, blockHeight: 10 },
  endIndexer: { blockTime: end, blockHeight: 20 },
};
const originalZone = env.TZ;
let root, container;

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(end);
  container = document.createElement("div");
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (originalZone === undefined) delete env.TZ;
  else env.TZ = originalZone;
});

function SaleTimes() {
  return (
    <PageProvider pageProperties={{ referenceTime: end - 1 }}>
      <main>
        <StartAt indexer={sale.initIndexer} />
        <EndAt indexer={sale.endIndexer} />
        <StartTime />
        <EndTime />
        <CoretimeSalesHistoryTimeRange data={sale} />
        <CoretimeSalesHistoryTimeBlock indexer={sale.initIndexer} />
        <CoretimeSalesHistorySection />
      </main>
    </PageProvider>
  );
}

function texts(selector) {
  return Array.from(
    container.querySelectorAll(selector),
    (el) => el.textContent,
  );
}

it("renders the opening and closing tags on the Coretime sale timeline", () => {
  container.innerHTML = renderToString(<CoretimeSalesHistorySection />);
  expect(texts("start-tag")).toEqual(["Sale Start"]);
  expect(texts("closed-tag")).toEqual(["Sale End"]);
});

it("renders UTC dates and filters the hidden timeline at request time even on a non-UTC server", () => {
  env.TZ = "Asia/Shanghai";
  container.innerHTML = renderToString(<SaleTimes />);
  expect(texts("time")).toEqual(["2026-12-13 19:42:06"]);
  expect(container.querySelector("time").title).toBe("19hrs 42mins ago");
  expect(texts("section")).toEqual([
    "2026-12-13 19:42:06#10",
    "2026-12-14 15:24:24#20",
  ]);
  expect(texts("aside")[0]).toBe("10, 2026-12-13 19:42:06");
});

it("hydrates UTC markup across midnight before switching dates, tooltips and events to browser time", async () => {
  env.TZ = "UTC";
  vi.setSystemTime(end - 1);
  container.innerHTML = renderToString(<SaleTimes />);
  const first = container.firstChild;
  env.TZ = "Asia/Shanghai";
  vi.setSystemTime(end);
  const onRecoverableError = vi.fn();
  await act(async () => {
    root = hydrateRoot(container, <SaleTimes />, { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.firstChild).toBe(first);
  expect(texts("section")).toEqual([
    "2026-12-14 03:42:06#10",
    "2026-12-14 23:24:24#20",
  ]);
  expect(texts("aside")).toEqual([
    "10, 2026-12-14 03:42:06",
    "Estimated: 20, 2026-12-14 23:24:24",
    "#10 - #20Start Time: 2026-12-14 03:42:06End Time: 2026-12-14 23:24:24",
  ]);
  expect(texts("a").slice(-3)).toEqual(Array(3).fill("2026-12-14"));
  expect(texts("time")).toEqual(["2026-12-14 03:42:06", "2026-12-14 23:24:24"]);
});

it("does not substitute the current date for a missing block time", () => {
  container.innerHTML = renderToString(<CoretimeSalesHistoryTimeBlock />);
  expect(texts("a")).toEqual(["-"]);
});

it("uses local times on the first commit of client navigation", () => {
  env.TZ = "Asia/Shanghai";
  root = createRoot(container);
  act(() => root.render(<div />));
  const commits = [];
  act(() =>
    root.render(
      <React.Profiler id="sale" onRender={() => commits.push(texts("time"))}>
        <SaleTimes />
      </React.Profiler>,
    ),
  );
  expect(commits).toEqual([["2026-12-14 03:42:06", "2026-12-14 23:24:24"]]);
});
