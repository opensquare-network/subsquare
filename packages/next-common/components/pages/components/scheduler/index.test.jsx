// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import PageProvider from "next-common/context/page";
import { getServerSideProps } from "./index";
import SchedulerTable from "./table";
import { useSchedulerAgendasWithScanHeight } from "next-common/hooks/useSchedulerAgendas";

vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn(async () => ({ result: { name: "viewer" } })) },
  backendApi: { fetch: vi.fn(async () => ({ result: { value: 123 } })) },
}));
vi.mock("next-common/utils/constants", () => ({ CACHE_KEY: {} }));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => null,
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
vi.mock("next-common/context/papi", () => ({
  PapiProvider: ({ children }) => children,
}));
vi.mock("next-common/hooks/useSchedulerAgendas", () => ({
  useSchedulerAgendasWithScanHeight: vi.fn(() => ({
    data: [],
    filteredData: [],
    loading: false,
  })),
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: () => <div />,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => <div>{children}</div>,
}));
vi.mock("./columns", () => ({
  useColumnsDef: () => [],
}));
vi.mock("./context", () => ({
  ExecutionTimeProvider: ({ children }) => children,
}));
vi.mock("./scheduledTreasurySpendPrompt", () => ({
  default: () => null,
}));

let root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("requests scan height once during SSR and exposes it on page properties", async () => {
  const result = await getServerSideProps({
    req: { headers: { "user-agent": "test" } },
    resolvedUrl: "/scheduler",
    query: {},
  });

  const scanHeightRequests = backendApi.fetch.mock.calls.filter(
    ([path]) => path === "inspect/scan-height",
  );
  expect(scanHeightRequests).toHaveLength(1);
  expect(result.props.pageProperties.scanHeight).toBe(123);
  expect(result.props.pageProperties.props.scanHeight).toBeUndefined();
});

it("reads scan height from page properties in the scheduler table", async () => {
  root = createRoot(document.createElement("div"));
  await act(async () =>
    root.render(
      <PageProvider
        pageProperties={{ scanHeight: 456, props: { scanHeight: 999 } }}
      >
        <SchedulerTable />
      </PageProvider>,
    ),
  );

  expect(useSchedulerAgendasWithScanHeight).toHaveBeenCalledWith(456);
});
