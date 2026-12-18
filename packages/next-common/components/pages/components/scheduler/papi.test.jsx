// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PapiContext from "next-common/context/papi";
import { getPapi } from "next-common/services/chain/papi";
import SchedulerPage from "./index";

vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn(async () => ({})) },
  backendApi: { fetch: vi.fn(async () => ({})) },
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(() => ({
    api: { name: "nested" },
    client: { destroy: vi.fn() },
  })),
  getPapiPallets: vi.fn(async () => []),
}));
vi.mock("react-redux", () => ({ useSelector: () => "wss://node" }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/utils/constants", () => ({
  CACHE_KEY: { themeMode: "themeMode" },
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ children }) => children,
}));
vi.mock("./table", async () => {
  const { useContextPapiApi } = await import("next-common/context/papi");
  return {
    default: function Table() {
      const api = useContextPapiApi();
      return <span>{api?.name ?? "none"}</span>;
    },
  };
});

let root, container;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("reuses the global PAPI connection instead of opening another client", async () => {
  await act(async () => {
    root.render(
      <PapiContext.Provider
        value={{
          api: { name: "global" },
          client: { destroy: vi.fn() },
          pallets: [],
        }}
      >
        <SchedulerPage />
      </PapiContext.Provider>,
    );
  });

  expect(getPapi).not.toHaveBeenCalled();
  expect(container.textContent).toBe("global");
});
