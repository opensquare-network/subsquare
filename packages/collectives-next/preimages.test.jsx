// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PapiProvider } from "next-common/context/papi";
import PreimagesPage from "./pages/preimages/index.jsx";

const connectPapi = vi.fn(() => ({
  api: {},
  client: { endpoint: "collectives" },
  pallets: [],
  error: null,
  retry: vi.fn(),
}));

vi.mock("next-common/context/papi/usePapiConnection", () => ({
  default: (...args) => connectPapi(...args),
}));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: () => "collectives",
}));
vi.mock("next-common/context/chain", () => ({
  default: ({ children }) => children,
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("react-redux", () => ({ useSelector: (select) => select() }));
vi.mock("next-common/components/layout/ListLayout", () => ({
  default: ({ children }) => <div>{children}</div>,
}));
vi.mock("next-common/components/preImages/preImagesList", () => ({
  default: () => <span>preimages list</span>,
}));
vi.mock("next-common/components/preImages/footer", () => ({
  default: () => null,
}));
vi.mock("next-common/services/serverSide", () => ({
  getServerSidePropsWithTracks: vi.fn(),
}));

let container, root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("uses the global PAPI provider without opening another connection", async () => {
  await act(async () =>
    root.render(
      <PapiProvider>
        <PreimagesPage />
      </PapiProvider>,
    ),
  );

  expect(container.textContent).toBe("preimages list");
  expect(connectPapi).toHaveBeenCalledOnce();
});
