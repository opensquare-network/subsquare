// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PapiContext, { useContextPapiApi } from "next-common/context/papi";
import { getPapi } from "next-common/services/chain/papi";
import useSchedulerAgendas from "next-common/hooks/useSchedulerAgendas";
import TreasurySpendsPageContent from "./pageContent";

vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(() => ({ api: null, client: { destroy: vi.fn() } })),
  getPapiPallets: vi.fn(async () => []),
}));
vi.mock("react-redux", () => ({ useSelector: () => "wss://node" }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ summary, summaryFooter }) => (
    <>
      {summary}
      {summaryFooter}
    </>
  ),
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/postList/treasurySpendsPostList", () => ({
  default: () => null,
}));
vi.mock("next-common/components/dropdownFilter/context", () => ({
  DropdownUrlFilterProvider: () => null,
}));
vi.mock("next-common/hooks/treasury/useTreasurySpendsList", () => ({
  default: () => ({ spends: {} }),
}));
vi.mock("./treasurySpendsPendingNotice", () => ({ default: () => null }));
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeTreasurySpendListItem",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/utils/constants", () => ({ CACHE_KEY: {} }));
vi.mock(
  "next-common/components/pages/components/scheduler/scheduledTreasurySpendPrompt",
  () => ({
    SelfContainedScheduledTreasurySpendPrompt: function Prompt() {
      const { data } = useSchedulerAgendas();
      return <span>{data[0]?.blockNumber}</span>;
    },
  }),
);
vi.mock("next-common/context/chain", () => ({ useChain: () => "hydradx" }));
vi.mock("next-common/utils/chain", () => ({ isKintsugiChain: () => false }));
vi.mock("next-common/utils/isHydradx", () => ({ default: () => true }));
vi.mock("next-common/components/summary/treasurySummary", () => ({
  TreasurySummaryWithPapi: function Summary() {
    return <span>{useContextPapiApi()?.name}</span>;
  },
  PapiTreasurySummary: () => <span>nested</span>,
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: "div",
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: "div",
}));
vi.mock(
  "next-common/components/summary/polkadotTreasurySummary/common/summaryLabelItem",
  () => ({ default: "div" }),
);
vi.mock("next-common/components/valueDisplay", () => ({ default: "div" }));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: "div",
}));
vi.mock("next-common/services/nextApi", () => ({ backendApi: {} }));

let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("uses the selected global API for both the Hydration summary and the scheduler prompt", async () => {
  for (const [name, height] of [
    ["A", 10],
    ["B", 20],
  ]) {
    const getEntries = vi.fn(async () => [{ keyArgs: [height], value: [{}] }]);
    const api = { name, query: { Scheduler: { Agenda: { getEntries } } } };
    await act(async () =>
      root.render(
        <PapiContext.Provider value={{ api }}>
          <TreasurySpendsPageContent chain="hydradx" />
        </PapiContext.Provider>,
      ),
    );
    expect(getPapi).not.toHaveBeenCalled();
    expect(getEntries).toHaveBeenCalledOnce();
    expect(container.textContent).toBe(`${name}${height}`);
  }
});
