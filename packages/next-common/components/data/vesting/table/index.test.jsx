// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import PapiContext, { useContextPapiApi } from "next-common/context/papi";
import usePapiConnection from "next-common/context/papi/usePapiConnection";
import VestingExplorerTable from "./index";

vi.mock("react-redux", () => ({ useSelector: () => "node" }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/context/papi/usePapiConnection", () => ({
  default: vi.fn(() => ({ api: { name: "nested" } })),
}));
vi.mock("next-common/context/vesting", () => ({
  VestingProvider: function VestingProvider() {
    return useContextPapiApi()?.name;
  },
}));
vi.mock("next-common/components/dataList", () => ({}));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({}));
vi.mock("next-common/components/styled/containers/scrollerX", () => ({}));
vi.mock("next-common/components/data/common/tableHeader", () => ({}));
vi.mock("next-common/utils/constants", () => ({}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => null }));
vi.mock("./columns", () => ({}));
vi.mock("../popup/detailPopup", () => ({}));
vi.mock("../hooks/useFilterAllVesting", () => ({}));
vi.mock("../context/vestPopupContext", () => ({
  VestPopupProvider: () => null,
}));
vi.mock("../newVest", () => ({}));

it("passes the global API to the vesting provider without connecting again", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    for (const name of ["node A", "node B"]) {
      act(() =>
        root.render(
          <PapiContext.Provider value={{ api: { name } }}>
            <VestingExplorerTable />
          </PapiContext.Provider>,
        ),
      );
      expect(container.textContent).toBe(name);
    }
    expect(usePapiConnection).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
